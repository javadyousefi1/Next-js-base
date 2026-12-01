import "reflect-metadata";
import * as assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";

import { Logger } from "@nestjs/common";
import { DataSource } from "typeorm";

import { databaseConfig } from "../src/config/database.config";
import { ENTITIES } from "../src/entities";
import { MessageHandler, MessagingWorker } from "../src/messaging/messaging-worker.service";
import { enqueueMessage } from "../src/messaging/outbox";
import { parkingQueue, RabbitMq } from "../src/messaging/rabbitmq.service";
import { FakeBroker } from "./support/fake-broker";

Logger.overrideLogger(false);

const database = process.env.TEST_DB_NAME;
const skip = database?.endsWith("_test")
  ? false
  : "set TEST_DB_NAME to a PostgreSQL database whose name ends in _test";

/** The real RabbitMq service, opening connections to the in-memory broker. */
class FakeBrokerRabbitMq extends RabbitMq {
  constructor(private readonly broker: FakeBroker) {
    super({} as never);
  }
  protected override async openConnection() {
    return this.broker.connect() as never;
  }
}

describe("messaging from outbox to handler (PostgreSQL + in-memory broker)", { skip }, () => {
  let db: DataSource;
  let broker: FakeBroker;
  let rabbit: FakeBrokerRabbitMq;
  let worker: MessagingWorker;

  before(async () => {
    db = new DataSource({
      type: "postgres",
      ...databaseConfig(),
      database,
      entities: ENTITIES,
      migrations: [__dirname + "/../src/database/migrations/*.ts"],
    });
    await db.initialize();
    await db.runMigrations();
  });

  after(() => db?.destroy());

  beforeEach(async () => {
    await db.query("TRUNCATE outbox_events");
    broker = new FakeBroker();
    rabbit = new FakeBrokerRabbitMq(broker);
    worker = new MessagingWorker(db, rabbit, { getOrThrow: () => 7 } as never);
  });

  /** One relay tick: connect if needed, then publish every due outbox message. */
  const relayOnce = () => (worker as never as { relay(): Promise<void> }).relay();
  const settled = () => sleep(20);

  function handler(queue: string, handle: MessageHandler["handle"]): MessageHandler {
    return { queue, parse: (payload) => payload, handle };
  }

  it("delivers a committed message to its handler exactly once and acks it", async () => {
    const received: unknown[] = [];
    worker.register(handler("orders.v1", async (payload) => void received.push(payload)));
    await db.transaction((tx) =>
      enqueueMessage(tx, "orders.v1", { orderId: 1 }, { source: "test" }),
    );

    await relayOnce();
    await settled();

    assert.deepEqual(received, [{ orderId: 1 }]);
    assert.equal(broker.messages("orders.v1").length, 0, "acked");
    const [row] = await db.query("SELECT published_at FROM outbox_events");
    assert.ok(row.published_at);
  });

  it("never publishes a message whose transaction rolled back", async () => {
    await assert.rejects(
      db.transaction(async (tx) => {
        await enqueueMessage(tx, "orders.v1", { orderId: 2 }, { source: "test" });
        throw new Error("business rule failed");
      }),
    );
    await relayOnce();
    assert.equal(broker.messages("orders.v1").length, 0);
  });

  it("stores messages for a destination that has no handler yet", async () => {
    await enqueueMessage(db.manager, "later.v1", { n: 1 }, { source: "test" });
    await relayOnce();
    assert.equal(broker.messages("later.v1").length, 1);
  });

  it("parks an invalid payload in the destination's parking queue", async () => {
    worker.register({
      queue: "strict.v1",
      parse: () => undefined,
      handle: async () => assert.fail("must not run"),
    });
    await enqueueMessage(db.manager, "strict.v1", { bad: true }, { source: "test" });
    await relayOnce();
    await settled();
    const [parked] = broker.messages(parkingQueue("strict.v1"));
    assert.equal(parked.properties.headers["x-parked-reason"], "invalid message");
    assert.equal(broker.messages("strict.v1").length, 0);
  });

  it("keeps a message through a database outage and handles it afterwards", async () => {
    let databaseUp = false;
    const received: unknown[] = [];
    worker.register(
      handler("billing.v1", async (payload) => {
        if (!databaseUp) throw Object.assign(new Error("down"), { code: "ECONNREFUSED" });
        received.push(payload);
      }),
    );
    await enqueueMessage(db.manager, "billing.v1", { invoice: 7 }, { source: "test" });

    await relayOnce();
    await settled();
    assert.equal(rabbit.isConnected(), false, "paused");
    assert.equal(broker.messages("billing.v1").length, 1, "message kept in the queue");

    databaseUp = true;
    rabbit.markHealthy();
    (rabbit as never as { resumeAt: number }).resumeAt = 0;
    await relayOnce();
    await settled();
    assert.deepEqual(received, [{ invoice: 7 }]);
    assert.equal(broker.messages("billing.v1").length, 0);
  });

  it("finishes running handlers before shutting down", async () => {
    let finished = false;
    worker.register(
      handler("slow.v1", async () => {
        await sleep(100);
        finished = true;
      }),
    );
    await enqueueMessage(db.manager, "slow.v1", {}, { source: "test" });
    await relayOnce();
    await settled();

    await worker.beforeApplicationShutdown();
    assert.equal(finished, true);
    assert.equal(broker.messages("slow.v1").length, 0, "acked before the connection closed");
  });

  it("does not let a closing channel of an old connection pause the new one", async () => {
    worker.register(handler("ping.v1", async () => {}));
    await relayOnce();
    const internals = rabbit as never as {
      connection: unknown;
      subscriptions: { channel: { close(): Promise<void> } }[];
    };
    const oldChannels = internals.subscriptions.map(({ channel }) => channel);

    // A reconnect that completes before the earlier channels report their close.
    internals.connection = undefined;
    await relayOnce();
    assert.equal(rabbit.isConnected(), true, "reconnected");
    for (const channel of oldChannels) await channel.close();

    assert.equal(rabbit.isConnected(), true, "an old channel did not pause the connection");
  });
});
