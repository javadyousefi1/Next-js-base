import { randomUUID } from "node:crypto";

import { DataSource, EntityManager, In } from "typeorm";

import { OutboxRecord } from "../entities/outbox-record.entity";

/**
 * The message as published to RabbitMQ. `id` is the outbox row ID and doubles as
 * the AMQP message ID, so every copy of a message shares it.
 */
export interface Message<Payload = unknown> {
  id: string;
  source: string;
  destination: string;
  payload: Payload;
}

const PUBLISH_BATCH_SIZE = 100;
const MAX_BATCHES_PER_RUN = 10;
const DELETE_BATCH_SIZE = 1000;

/**
 * Writes a message to the outbox. Pass the transaction that writes the rows the
 * message is about: the message then exists exactly when those rows do, and the
 * worker publishes it at least once after commit.
 */
export async function enqueueMessage(
  tx: EntityManager,
  destination: string,
  payload: unknown,
  { source, delaySeconds = 0 }: { source: string; delaySeconds?: number },
): Promise<void> {
  await tx
    .createQueryBuilder()
    .insert()
    .into(OutboxRecord)
    .values({
      id: randomUUID(),
      source,
      destination,
      payload,
      availableAt: () => "now() + make_interval(secs => :delaySeconds)",
    })
    .setParameter("delaySeconds", delaySeconds)
    .execute();
}

/**
 * Publishes due outbox messages in batches. Each batch is claimed with
 * FOR UPDATE SKIP LOCKED, so several workers never publish the same row, and a
 * row is marked published only after `publish` resolved (the broker confirmed
 * it). A crash in between publishes it again: delivery is at least once.
 * Throws after committing if any message failed, so the caller can back off.
 */
export async function publishDueMessages(
  db: DataSource,
  publish: (message: Message) => Promise<void>,
): Promise<number> {
  let published = 0;
  for (let batch = 0; batch < MAX_BATCHES_PER_RUN; batch++) {
    let failure: unknown;
    const claimed = await db.transaction(async (tx) => {
      const due = await tx
        .createQueryBuilder(OutboxRecord, "message")
        .setLock("pessimistic_write")
        .setOnLocked("skip_locked")
        .where("message.publishedAt IS NULL")
        .andWhere("message.availableAt <= now()")
        .orderBy("message.availableAt")
        .addOrderBy("message.id")
        .limit(PUBLISH_BATCH_SIZE)
        .getMany();

      // Publish the whole batch at once and wait for every broker confirm.
      const results = await Promise.allSettled(
        due.map(({ id, source, destination, payload }) =>
          publish({ id, source, destination, payload }),
        ),
      );
      const confirmedIds = due.filter((_, i) => results[i].status === "fulfilled").map((m) => m.id);
      if (confirmedIds.length) {
        await tx.update(OutboxRecord, { id: In(confirmedIds) }, { publishedAt: () => "now()" });
      }
      published += confirmedIds.length;
      failure = results.find((r): r is PromiseRejectedResult => r.status === "rejected")?.reason;
      return due.length;
    });
    if (failure) throw failure;
    if (claimed < PUBLISH_BATCH_SIZE) break;
  }
  return published;
}

/** Deletes published messages older than `retentionDays`. Unpublished ones are never touched. */
export async function deletePublishedMessages(
  db: DataSource,
  retentionDays: number,
): Promise<number> {
  let deleted = 0;
  for (;;) {
    const { affected } = await db
      .createQueryBuilder()
      .delete()
      .from(OutboxRecord)
      .where(
        `id IN (SELECT id FROM outbox_events
                WHERE published_at < now() - make_interval(days => :days) LIMIT :limit)`,
        { days: retentionDays, limit: DELETE_BATCH_SIZE },
      )
      .execute();
    deleted += affected ?? 0;
    if ((affected ?? 0) < DELETE_BATCH_SIZE) return deleted;
  }
}

/** Reads a message from a delivery body, or undefined when it is not one. */
export function parseMessage(content: Buffer): Message | undefined {
  try {
    const message = JSON.parse(content.toString()) as Partial<Message>;
    const valid =
      typeof message?.id === "string" &&
      typeof message.source === "string" &&
      typeof message.destination === "string" &&
      "payload" in message;
    return valid ? (message as Message) : undefined;
  } catch {
    return undefined;
  }
}
