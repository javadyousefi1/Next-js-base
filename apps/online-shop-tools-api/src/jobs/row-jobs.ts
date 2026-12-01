import { Logger } from "@nestjs/common";
import { DataSource, EntityManager, EntityTarget, FindOptionsRelations } from "typeorm";

import { enqueueMessage } from "../messaging/outbox";
import { refundCharge } from "../modules/wallet/ledger";
import { JobRow } from "./job-row";

/** The queue message: which row, which attempt, and how often an outage deferred it. */
export interface JobMessage {
  id: string;
  attempt: number;
  deferral: number;
}

/**
 * What a job run produced:
 * - succeeded: the result is stored under `resultKey`;
 * - failed: a problem with this row's inputs or generation; the row is failed at
 *   once (no retries) and its credits are refunded;
 * - deferred: a dependency (storage, AI) was unavailable; the same attempt runs later.
 */
export type JobOutcome =
  | { result: "succeeded"; resultKey: string }
  | { result: "failed"; reason: string }
  | { result: "deferred"; reason: string };

/** Rows from before retries were dropped may still wait for attempts 2–4. */
const MAX_ATTEMPT = 4;
/** After this many recoveries a lost row is failed instead of looping. */
const MAX_RECOVERIES = 3;
const RECOVER_BATCH_SIZE = 100;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** An outage defers the same attempt: 30 s, doubling up to 10 minutes. */
export function deferralDelaySeconds(deferral: number): number {
  return Math.min(30 * 2 ** Math.min(deferral, 10), 600);
}

/**
 * The state machine of a background job that produces one result for one row.
 * PostgreSQL is the source of truth: the row says which attempt may record a
 * result, so duplicate and stale messages are harmless.
 *
 * A processor uses it in three steps:
 *   const row = await jobs.load(db, message);        // undefined: nothing to do
 *   const outcome = await doTheWork(row);            // outside any transaction
 *   await jobs.settle(db, message, outcome);         // locks the row, records the outcome
 */
export class RowJobs<Row extends JobRow> {
  private readonly logger: Logger;

  constructor(
    /** For logs, like "Catalog item". */
    private readonly name: string,
    private readonly entity: EntityTarget<Row>,
    /** Queue name, versioned like `generation.create.v1`. */
    readonly queue: string,
    /** Message source, for tracing. */
    private readonly source: string,
    /** The ledger reference type its credits were charged under, like "generation". */
    readonly referenceType: string,
  ) {
    this.logger = new Logger(`${name} jobs`);
  }

  /** Writes a job to the outbox in the caller's transaction. */
  async enqueue(
    tx: EntityManager,
    job: { id: string; attempt: number; deferral?: number },
    delaySeconds = 0,
  ): Promise<void> {
    await enqueueMessage(
      tx,
      this.queue,
      { deferral: 0, ...job },
      { source: this.source, delaySeconds },
    );
  }

  /** Validates a message payload, or returns undefined so the message is parked. */
  parse(payload: unknown): JobMessage | undefined {
    const { id, attempt, deferral = 0 } = (payload ?? {}) as Partial<JobMessage>;
    const valid =
      typeof id === "string" &&
      UUID.test(id) &&
      Number.isInteger(attempt) &&
      attempt >= 1 &&
      attempt <= MAX_ATTEMPT &&
      Number.isInteger(deferral) &&
      deferral >= 0;
    return valid ? { id, attempt, deferral } : undefined;
  }

  /** Loads the row if it still waits for exactly this attempt; otherwise undefined. */
  async load(
    db: DataSource,
    message: JobMessage,
    relations?: FindOptionsRelations<Row>,
  ): Promise<Row | undefined> {
    const row = await db.manager.findOne(this.entity, {
      where: { id: message.id } as never,
      relations,
    });
    return isPending(row, message.attempt) ? row : undefined;
  }

  /**
   * Locks the row and records the outcome, unless another delivery already settled
   * this attempt. A deferral is enqueued, and a failure refunded, in the same transaction.
   */
  async settle(db: DataSource, message: JobMessage, outcome: JobOutcome): Promise<void> {
    await db.transaction(async (tx) => {
      const row = await tx.findOne(this.entity, {
        where: { id: message.id } as never,
        lock: { mode: "pessimistic_write" },
      });
      if (!isPending(row, message.attempt)) return;

      if (outcome.result === "succeeded") {
        await this.update(tx, message.id, { status: "completed", resultKey: outcome.resultKey });
      } else if (outcome.result === "deferred") {
        await this.defer(tx, message, outcome.reason);
      } else {
        this.logger.warn(`${this.name} ${message.id} failed: ${outcome.reason}`);
        await this.fail(tx, message.id, outcome.reason);
      }
    });
  }

  /**
   * Re-enqueues one batch of rows whose job was lost: still pending, enqueued more
   * than `staleMinutes` ago, and with no unpublished message in the outbox. Call
   * only while the queue has no ready messages, so a backlog never looks lost.
   * Returns how many rows it changed.
   */
  async recoverLost(db: DataSource, staleMinutes: number): Promise<number> {
    return db.transaction(async (tx) => {
      const lost = await tx
        .createQueryBuilder(this.entity, "row")
        .setLock("pessimistic_write")
        .setOnLocked("skip_locked")
        .where("row.status IN ('queued', 'retrying')")
        .andWhere("row.enqueuedAt < now() - make_interval(mins => :stale)", { stale: staleMinutes })
        .andWhere(
          `NOT EXISTS (SELECT 1 FROM outbox_events message
                       WHERE message.published_at IS NULL
                         AND message.destination = :queue
                         AND message.payload->>'id' = row.id::text)`,
          { queue: this.queue },
        )
        .orderBy("row.enqueuedAt")
        .limit(RECOVER_BATCH_SIZE)
        .getMany();

      for (const row of lost) {
        if (row.recoveryCount >= MAX_RECOVERIES) {
          this.logger.error(`${this.name} ${row.id} lost its job too often, marking failed`);
          await this.fail(tx, row.id, "Its job was lost too many times");
          continue;
        }
        this.logger.warn(`Re-enqueuing lost ${this.name.toLowerCase()} ${row.id}`);
        await this.update(tx, row.id, {
          recoveryCount: row.recoveryCount + 1,
          enqueuedAt: () => "now()",
        });
        await this.enqueue(tx, { id: row.id, attempt: row.attempt });
      }
      return lost.length;
    });
  }

  /**
   * Fails and refunds one batch of rows that waited longer than `maxWaitMinutes`
   * since they were requested. A result that still arrives later is discarded.
   * Returns how many rows it changed.
   */
  async expireOverdue(db: DataSource, maxWaitMinutes: number): Promise<number> {
    return db.transaction(async (tx) => {
      const overdue = await tx
        .createQueryBuilder(this.entity, "row")
        .setLock("pessimistic_write")
        .setOnLocked("skip_locked")
        .where("row.status IN ('queued', 'retrying')")
        .andWhere("row.createdAt < now() - make_interval(mins => :wait)", { wait: maxWaitMinutes })
        .orderBy("row.createdAt")
        .limit(RECOVER_BATCH_SIZE)
        .getMany();
      for (const row of overdue) {
        this.logger.error(
          `${this.name} ${row.id} waited over ${maxWaitMinutes} minutes, failing it`,
        );
        await this.fail(tx, row.id, `Not finished within ${maxWaitMinutes} minutes`);
      }
      return overdue.length;
    });
  }

  get batchSize(): number {
    return RECOVER_BATCH_SIZE;
  }

  /** Same attempt again later: an outage never fails a row. */
  private async defer(tx: EntityManager, { id, attempt, deferral }: JobMessage, reason: string) {
    const delay = deferralDelaySeconds(deferral);
    this.logger.warn(`Deferring ${this.name.toLowerCase()} ${id} by ${delay}s: ${reason}`);
    await this.update(tx, id, { enqueuedAt: () => "now()" });
    await this.enqueue(tx, { id, attempt, deferral: deferral + 1 }, delay);
  }

  /** Fails the row with its reason and refunds its credits, in the caller's transaction. */
  private async fail(tx: EntityManager, id: string, reason: string) {
    await this.update(tx, id, { status: "failed", failureReason: reason });
    await refundCharge(tx, this.referenceType, id, reason);
  }

  private update(tx: EntityManager, id: string, changes: Record<string, unknown>) {
    return tx.update(this.entity, id, changes as never);
  }
}

/** True when the row still waits for exactly this attempt. */
function isPending(row: JobRow | null, attempt: number): boolean {
  return (
    row !== null && row.attempt === attempt && row.status !== "completed" && row.status !== "failed"
  );
}
