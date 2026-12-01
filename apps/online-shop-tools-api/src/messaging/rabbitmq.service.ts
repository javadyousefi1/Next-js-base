import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Channel, ChannelModel, ConfirmChannel, ConsumeMessage, connect } from "amqplib";

/** All messages go through one durable direct exchange, routed by queue name. */
const EXCHANGE = "shop.events";
const CONNECT_TIMEOUT_MS = 5000;
const CONFIRM_TIMEOUT_MS = 5000;
/** After a failure: wait 1 s, doubling up to one minute, before reconnecting. */
const MAX_BACKOFF_MS = 60_000;

/** A received message. Call exactly one of `ack` or `requeue`. */
export interface Delivery {
  content: Buffer;
  messageId?: string;
  redelivered: boolean;
  ack(): void;
  requeue(): void;
}

/** Where messages a handler cannot process are kept for inspection. */
export function parkingQueue(queue: string): string {
  return `${queue}.parked`;
}

/**
 * The worker's RabbitMQ connection: connect with backoff, publish with broker
 * confirms, consume. After any failure `pause` closes the connection and keeps it
 * closed for a backoff period; the worker reconnects and subscribes again.
 */
@Injectable()
export class RabbitMq {
  private readonly logger = new Logger(RabbitMq.name);
  private connection?: ChannelModel;
  private publisher?: ConfirmChannel;
  private subscriptions: { channel: Channel; consumerTag: string }[] = [];
  private declaredQueues = new Set<string>();
  private returnedIds = new Set<string>();
  private failures = 0;
  private resumeAt = 0;
  private closed = false;

  constructor(private readonly config: ConfigService) {}

  isConnected(): boolean {
    return this.connection !== undefined;
  }

  /** Opens the connection and publisher channel. Returns false while paused or closed. */
  async connect(): Promise<boolean> {
    if (this.connection) return true;
    if (this.closed || Date.now() < this.resumeAt) return false;

    const connection = await this.openConnection();
    try {
      connection.on("error", () => this.logger.warn("RabbitMQ connection error"));
      connection.once("close", () => this.forget(connection));
      const publisher = await connection.createConfirmChannel();
      this.watch(connection, publisher, "publisher channel");
      // The broker returns an unroutable message before confirming it.
      publisher.on("return", (message: ConsumeMessage) => {
        if (message.properties.messageId) this.returnedIds.add(message.properties.messageId);
      });
      this.connection = connection;
      this.publisher = publisher;
      this.subscriptions = [];
      this.declaredQueues = new Set();
      this.returnedIds = new Set();
      return true;
    } catch (error) {
      await connection.close().catch(() => undefined);
      throw error;
    }
  }

  /** Call after the connection did useful work, to reset the backoff. */
  markHealthy(): void {
    this.failures = 0;
  }

  /** Closes the connection and waits before reconnecting. Many callers count as one failure. */
  async pause(reason: string): Promise<void> {
    if (Date.now() >= this.resumeAt) {
      const wait = Math.min(1000 * 2 ** this.failures, MAX_BACKOFF_MS);
      this.failures++;
      this.resumeAt = Date.now() + wait;
      this.logger.warn(`RabbitMQ paused for ${wait / 1000}s: ${reason}`);
    }
    await this.disconnect();
  }

  /**
   * Publishes a persistent message to a queue and resolves once the broker stored
   * it. Rejects if the broker refuses it, returns it as unroutable, or does not
   * confirm in time. Declaring the queue first stores it even with no consumer yet.
   */
  async publish(
    queue: string,
    content: Buffer,
    options: { messageId?: string; headers?: Record<string, string> } = {},
  ): Promise<void> {
    const channel = this.publisher;
    if (!channel) throw new Error("RabbitMQ is not connected");
    if (!this.declaredQueues.has(queue)) {
      await declareQueue(channel, queue);
      this.declaredQueues.add(queue);
    }

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const finish = (error?: unknown) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const returned =
          options.messageId !== undefined && this.returnedIds.delete(options.messageId);
        if (error || returned) reject(error ?? new Error(`Unroutable message to ${queue}`));
        else resolve();
      };
      const timer = setTimeout(
        () => finish(new Error("RabbitMQ confirm timed out")),
        CONFIRM_TIMEOUT_MS,
      );
      try {
        channel.publish(
          EXCHANGE,
          queue,
          content,
          { ...options, persistent: true, mandatory: true, contentType: "application/json" },
          (error) => finish(error),
        );
      } catch (error) {
        finish(error);
      }
    });
  }

  /** Subscribes to a queue (and declares its parking queue) with at most `prefetch` unacked messages. */
  async consume(queue: string, prefetch: number, onDelivery: (delivery: Delivery) => void) {
    const connection = this.connection;
    if (!connection) throw new Error("RabbitMQ is not connected");
    const channel = await connection.createChannel();
    this.watch(connection, channel, `${queue} channel`);
    await declareQueue(channel, queue);
    await declareQueue(channel, parkingQueue(queue));
    await channel.prefetch(prefetch);
    const { consumerTag } = await channel.consume(
      queue,
      (message) => {
        // A null message means the broker cancelled the subscription.
        if (!message) void this.pauseIfCurrent(connection, `${queue} subscription cancelled`);
        else onDelivery(toDelivery(channel, message));
      },
      { noAck: false },
    );
    this.subscriptions.push({ channel, consumerTag });
  }

  /** Stops receiving new messages; messages already delivered can still be settled. */
  async cancelSubscriptions(): Promise<void> {
    await Promise.allSettled(
      this.subscriptions.map(({ channel, consumerTag }) => channel.cancel(consumerTag)),
    );
  }

  /** Ready (undelivered) messages in a queue, or undefined when not connected. */
  async readyMessages(queue: string): Promise<number | undefined> {
    if (!this.connection) return undefined;
    let channel: Channel | undefined;
    try {
      channel = await this.connection.createChannel();
      return (await channel.checkQueue(queue)).messageCount;
    } catch {
      return undefined;
    } finally {
      await channel?.close().catch(() => undefined);
    }
  }

  /** Closes for good, at shutdown. */
  async close(): Promise<void> {
    this.closed = true;
    await this.disconnect();
  }

  /** Opens the AMQP connection. Tests override it to use an in-memory broker. */
  protected openConnection(): Promise<ChannelModel> {
    return connect(this.config.getOrThrow<string>("rabbitmqUrl"), { timeout: CONNECT_TIMEOUT_MS });
  }

  /** A channel that closes unexpectedly pauses its connection, but only if that is still the current one. */
  private watch(connection: ChannelModel, channel: Channel, name: string) {
    channel.on("error", () => undefined); // Reported through "close".
    channel.once("close", () => void this.pauseIfCurrent(connection, `${name} closed`));
  }

  private async pauseIfCurrent(connection: ChannelModel, reason: string) {
    if (!this.closed && this.connection === connection) await this.pause(reason);
  }

  private forget(connection: ChannelModel) {
    if (this.connection !== connection) return;
    this.connection = undefined;
    this.publisher = undefined;
  }

  private async disconnect(): Promise<void> {
    const connection = this.connection;
    this.forget(connection);
    await connection?.close().catch(() => undefined);
  }
}

/** Declares a durable queue bound to the exchange under its own name. Idempotent. */
async function declareQueue(channel: Channel, queue: string): Promise<void> {
  await channel.assertExchange(EXCHANGE, "direct", { durable: true });
  await channel.assertQueue(queue, { durable: true });
  await channel.bindQueue(queue, EXCHANGE, queue);
}

function toDelivery(channel: Channel, message: ConsumeMessage): Delivery {
  // Settling on a closed channel throws; RabbitMQ then redelivers the message itself.
  const settle = (action: () => void) => {
    try {
      action();
    } catch {
      // Redelivered by the broker.
    }
  };
  return {
    content: message.content,
    messageId: message.properties.messageId,
    redelivered: message.fields.redelivered,
    ack: () => settle(() => channel.ack(message)),
    requeue: () => settle(() => channel.nack(message, false, true)),
  };
}
