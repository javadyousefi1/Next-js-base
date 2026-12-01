import { EventEmitter } from "node:events";

/**
 * In-memory stand-in for the part of RabbitMQ the messaging module uses: direct
 * routing by queue name, prefetch, ack/nack, `return` for unroutable mandatory
 * messages, and redelivery of unacked messages when a channel closes.
 */
interface StoredMessage {
  content: Buffer;
  properties: { messageId?: string; headers?: Record<string, string> };
  redelivered: boolean;
}

interface Subscription {
  channel: FakeChannel;
  tag: string;
  onMessage: (message: unknown) => void;
}

export class FakeBroker {
  readonly queues = new Map<string, StoredMessage[]>();
  private readonly subscriptions = new Map<string, Subscription>();
  private nextTag = 0;

  connect(): FakeConnection {
    return new FakeConnection(this);
  }

  messages(queue: string): StoredMessage[] {
    return this.queues.get(queue) ?? [];
  }

  declare(queue: string) {
    if (!this.queues.has(queue)) this.queues.set(queue, []);
  }

  /** Returns false when no queue is bound under the routing key. */
  route(queue: string, message: StoredMessage): boolean {
    const stored = this.queues.get(queue);
    if (!stored) return false;
    stored.push(message);
    this.dispatch(queue);
    return true;
  }

  requeue(queue: string, message: StoredMessage) {
    this.queues.get(queue)?.unshift({ ...message, redelivered: true });
    this.dispatch(queue);
  }

  subscribe(queue: string, subscription: Subscription) {
    this.subscriptions.set(queue, subscription);
    this.dispatch(queue);
  }

  unsubscribe(tag: string) {
    for (const [queue, subscription] of this.subscriptions) {
      if (subscription.tag === tag) this.subscriptions.delete(queue);
    }
  }

  newTag(): string {
    return `tag-${++this.nextTag}`;
  }

  dispatch(queue: string) {
    const subscription = this.subscriptions.get(queue);
    const stored = this.queues.get(queue);
    while (subscription && stored?.length && subscription.channel.canTake()) {
      const message = stored.shift();
      const delivery = subscription.channel.track(queue, message);
      setImmediate(() => subscription.onMessage(delivery));
    }
  }
}

class FakeConnection extends EventEmitter {
  private readonly channels: FakeChannel[] = [];

  constructor(private readonly broker: FakeBroker) {
    super();
  }

  async createChannel() {
    const channel = new FakeChannel(this.broker);
    this.channels.push(channel);
    return channel;
  }

  createConfirmChannel() {
    return this.createChannel();
  }

  async close() {
    for (const channel of this.channels) await channel.close();
    this.emit("close");
  }
}

class FakeChannel extends EventEmitter {
  private prefetchCount = Infinity;
  private readonly unacked = new Map<number, { queue: string; message: StoredMessage }>();
  private nextDeliveryTag = 0;
  private closed = false;
  private readonly tags = new Set<string>();

  constructor(private readonly broker: FakeBroker) {
    super();
  }

  async assertExchange() {}
  async assertQueue(queue: string) {
    this.broker.declare(queue);
  }
  async bindQueue() {}
  async prefetch(count: number) {
    this.prefetchCount = count;
  }
  async checkQueue(queue: string) {
    return { messageCount: this.broker.messages(queue).length };
  }

  async consume(queue: string, onMessage: (message: unknown) => void) {
    const tag = this.broker.newTag();
    this.tags.add(tag);
    this.broker.subscribe(queue, { channel: this, tag, onMessage });
    return { consumerTag: tag };
  }

  async cancel(tag: string) {
    this.tags.delete(tag);
    this.broker.unsubscribe(tag);
  }

  publish(
    _exchange: string,
    queue: string,
    content: Buffer,
    options: { messageId?: string; headers?: Record<string, string>; mandatory?: boolean },
    confirm?: (error: Error | null) => void,
  ) {
    const message = { content, properties: options, redelivered: false };
    if (!this.broker.route(queue, message) && options.mandatory) {
      this.emit("return", { properties: options });
    }
    setImmediate(() => confirm?.(null));
    return true;
  }

  canTake(): boolean {
    return !this.closed && this.unacked.size < this.prefetchCount;
  }

  track(queue: string, message: StoredMessage) {
    const deliveryTag = ++this.nextDeliveryTag;
    this.unacked.set(deliveryTag, { queue, message });
    return {
      content: message.content,
      fields: { deliveryTag, redelivered: message.redelivered },
      properties: message.properties,
    };
  }

  ack(delivery: { fields: { deliveryTag: number } }) {
    this.settle(delivery, false);
  }

  nack(delivery: { fields: { deliveryTag: number } }, _allUpTo: boolean, requeue: boolean) {
    this.settle(delivery, requeue);
  }

  async close() {
    if (this.closed) return;
    this.closed = true;
    for (const tag of this.tags) this.broker.unsubscribe(tag);
    for (const { queue, message } of this.unacked.values()) this.broker.requeue(queue, message);
    this.unacked.clear();
    this.emit("close");
  }

  private settle({ fields }: { fields: { deliveryTag: number } }, requeue: boolean) {
    if (this.closed) throw new Error("Channel closed");
    const entry = this.unacked.get(fields.deliveryTag);
    if (!entry) throw new Error("Unknown delivery tag");
    this.unacked.delete(fields.deliveryTag);
    if (requeue) this.broker.requeue(entry.queue, entry.message);
    else this.broker.dispatch(entry.queue);
  }
}
