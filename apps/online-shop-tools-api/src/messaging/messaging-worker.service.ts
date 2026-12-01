import { setTimeout as delay } from "node:timers/promises";

import {
  BeforeApplicationShutdown,
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DataSource } from "typeorm";

import { isDatabaseOutage, isTransientDatabaseError } from "../common/helpers/database-errors";
import { PeriodicTask } from "../common/helpers/periodic-task";
import { deletePublishedMessages, parseMessage, publishDueMessages } from "./outbox";
import { Delivery, parkingQueue, RabbitMq } from "./rabbitmq.service";

/**
 * Consumes one queue. Register it with `MessagingWorker.register` (usually in the
 * feature's `onModuleInit`). Messages arrive at least once and in no fixed order,
 * so `handle` must be idempotent: a second copy must not repeat its side effects.
 */
export interface MessageHandler<Payload = unknown> {
  /** Queue name, versioned like `catalog.item.generate.v1`. */
  readonly queue: string;
  /** Messages this process handles at once from this queue. Default 10. */
  readonly concurrency?: number;
  /** Validates the payload. Undefined or null parks the message as invalid. */
  parse(payload: unknown): Payload | undefined | null;
  /** Resolve to ack. Throwing retries (see `onFailure`). */
  handle(payload: Payload, context: { messageId: string; redelivered: boolean }): Promise<void>;
}

const RELAY_INTERVAL_MS = 1000;
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;
const RETRY_DELAY_MS = 5000;

/**
 * Runs messaging in a worker process:
 * - every second: connect if needed, subscribe the handlers, publish due outbox messages;
 * - for each delivery: run its handler, then ack, requeue or park it (never drop it);
 * - every hour: delete old published outbox messages;
 * - on shutdown: stop receiving, finish running handlers, close the connection.
 */
@Injectable()
export class MessagingWorker implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger(MessagingWorker.name);
  private readonly handlers = new Map<string, MessageHandler>();
  private readonly running = new Set<Promise<void>>();
  private stopping = false;
  private readonly relayTask = new PeriodicTask(
    this.logger,
    "Outbox relay",
    RELAY_INTERVAL_MS,
    () => this.relay(),
  );
  private readonly cleanupTask = new PeriodicTask(
    this.logger,
    "Outbox cleanup",
    CLEANUP_INTERVAL_MS,
    () => this.cleanup(),
  );

  constructor(
    private readonly db: DataSource,
    private readonly rabbit: RabbitMq,
    private readonly config: ConfigService,
  ) {}

  /** Adds a handler for its queue. Call before the application starts. */
  register(handler: MessageHandler): void {
    if (this.handlers.has(handler.queue)) {
      throw new Error(`A handler for ${handler.queue} is already registered`);
    }
    this.handlers.set(handler.queue, handler);
  }

  onApplicationBootstrap() {
    this.relayTask.start();
    this.cleanupTask.start();
  }

  async beforeApplicationShutdown() {
    this.stopping = true;
    await this.rabbit.cancelSubscriptions();
    await Promise.allSettled(this.running);
    await Promise.all([this.relayTask.stop(), this.cleanupTask.stop()]);
    await this.rabbit.close();
  }

  // ── Publishing ──────────────────────────────────────────────────────────────

  private async relay() {
    try {
      if (!this.rabbit.isConnected()) {
        if (this.stopping || !(await this.rabbit.connect())) return;
        await this.subscribeAll();
      }
      await publishDueMessages(this.db, (message) =>
        this.rabbit.publish(message.destination, Buffer.from(JSON.stringify(message)), {
          messageId: message.id,
        }),
      );
      this.rabbit.markHealthy();
    } catch (error) {
      await this.rabbit.pause(error instanceof Error ? error.message : "relay failed");
    }
  }

  private async cleanup() {
    const deleted = await deletePublishedMessages(
      this.db,
      this.config.getOrThrow<number>("outboxRetentionDays"),
    );
    if (deleted) this.logger.log(`Deleted ${deleted} published outbox messages`);
  }

  // ── Consuming ───────────────────────────────────────────────────────────────

  private async subscribeAll() {
    for (const handler of this.handlers.values()) {
      await this.rabbit.consume(handler.queue, handler.concurrency ?? 10, (delivery) => {
        if (this.stopping) return delivery.requeue();
        const task = this.deliver(handler, delivery).finally(() => this.running.delete(task));
        this.running.add(task);
      });
    }
  }

  private async deliver(handler: MessageHandler, delivery: Delivery) {
    const message = parseMessage(delivery.content);
    const payload = message ? handler.parse(message.payload) : undefined;
    if (payload === undefined || payload === null) {
      await this.park(handler.queue, delivery, "invalid message");
      return;
    }

    if (delivery.redelivered) this.logger.log(`Redelivered ${handler.queue} message ${message.id}`);
    try {
      await handler.handle(payload, { messageId: message.id, redelivered: delivery.redelivered });
      delivery.ack();
    } catch (error) {
      await this.onFailure(handler.queue, delivery, error);
    }
  }

  /**
   * - Database outage: keep the message and pause, so nothing runs until it is back.
   * - Transient database error, or a first failure: requeue after a short delay.
   * - Second failure for another reason: park it, so it cannot block the queue.
   */
  private async onFailure(queue: string, delivery: Delivery, error: unknown) {
    const reason = error instanceof Error ? error.message : String(error);
    if (isDatabaseOutage(error)) {
      delivery.requeue();
      await this.rabbit.pause(`database unavailable (${queue})`);
    } else if (isTransientDatabaseError(error) || !delivery.redelivered) {
      this.logger.warn(`${queue} message failed, requeuing: ${reason}`);
      await delay(RETRY_DELAY_MS);
      delivery.requeue();
    } else {
      this.logger.error(`${queue} message failed again: ${reason}`);
      await this.park(queue, delivery, "processing error");
    }
  }

  /** Acks only after the broker confirmed the copy in the parking queue; otherwise requeues. */
  private async park(queue: string, delivery: Delivery, reason: string) {
    try {
      await this.rabbit.publish(parkingQueue(queue), delivery.content, {
        messageId: delivery.messageId,
        headers: { "x-parked-reason": reason },
      });
    } catch {
      delivery.requeue();
      await this.rabbit.pause(`could not park a ${queue} message`);
      return;
    }
    this.logger.warn(`Parked a ${queue} message: ${reason}`);
    delivery.ack();
  }
}
