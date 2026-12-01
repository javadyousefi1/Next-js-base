import * as assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";

import { Logger } from "@nestjs/common";

import { MessageHandler, MessagingWorker } from "../src/messaging/messaging-worker.service";
import { parseMessage } from "../src/messaging/outbox";
import { parkingQueue, RabbitMq } from "../src/messaging/rabbitmq.service";

Logger.overrideLogger(false);

const outage = () => Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });

describe("message parsing", () => {
  it("parses a valid message and rejects anything else", () => {
    const message = { id: randomUUID(), source: "s", destination: "d", payload: { a: 1 } };
    assert.deepEqual(parseMessage(Buffer.from(JSON.stringify(message))), message);
    assert.equal(parseMessage(Buffer.from(JSON.stringify({ id: 1 }))), undefined);
    assert.equal(parseMessage(Buffer.from("garbage")), undefined);
  });
});

describe("RabbitMq backoff", () => {
  it("doubles from 1 s to one minute and counts concurrent failures once", async () => {
    const rabbit = new RabbitMq({} as never) as never as {
      pause(reason: string): Promise<void>;
      resumeAt: number;
    };
    const waits = [];
    for (let i = 0; i < 8; i++) {
      await rabbit.pause("test");
      const wait = Math.round((rabbit.resumeAt - Date.now()) / 1000);
      await rabbit.pause("same outage");
      assert.equal(Math.round((rabbit.resumeAt - Date.now()) / 1000), wait, "counted once");
      waits.push(wait);
      rabbit.resumeAt = 0;
    }
    assert.deepEqual(waits, [1, 2, 4, 8, 16, 32, 60, 60]);
  });
});

/** A worker with a fake RabbitMq; `calls` records every broker interaction. */
function setup(handle: () => Promise<void>, { parkingWorks = true } = {}) {
  const calls: unknown[][] = [];
  const rabbit = {
    isConnected: () => false,
    connect: async () => {
      calls.push(["connect"]);
      return true;
    },
    pause: async () => void calls.push(["pause"]),
    publish: async (queue: string, _content: Buffer, options: { headers?: unknown }) => {
      calls.push(["publish", queue, options.headers]);
      if (!parkingWorks) throw new Error("refused");
    },
  };
  const worker = new MessagingWorker({} as never, rabbit as never, {} as never);
  const handler: MessageHandler<{ ok: true }> = {
    queue: "test.v1",
    parse: (payload) => ((payload as { ok?: boolean })?.ok ? { ok: true } : undefined),
    handle,
  };
  const internals = worker as never as {
    stopping: boolean;
    relay(): Promise<void>;
    deliver(handler: MessageHandler, delivery: unknown): Promise<void>;
  };
  const deliver = (payload: unknown, redelivered = false) =>
    internals.deliver(handler, {
      content: Buffer.from(
        JSON.stringify({ id: "m1", source: "s", destination: "test.v1", payload }),
      ),
      messageId: "m1",
      redelivered,
      ack: () => calls.push(["ack"]),
      requeue: () => calls.push(["requeue"]),
    });
  return { worker, internals, handler, calls, deliver };
}

describe("MessagingWorker deliveries", () => {
  it("acks after the handler resolves", async () => {
    const { calls, deliver } = setup(async () => {});
    await deliver({ ok: true });
    assert.deepEqual(calls, [["ack"]]);
  });

  it("parks an invalid payload with a confirmed copy before acking", async () => {
    const { calls, deliver } = setup(async () => {});
    await deliver({ ok: false });
    assert.deepEqual(calls, [
      ["publish", parkingQueue("test.v1"), { "x-parked-reason": "invalid message" }],
      ["ack"],
    ]);
  });

  it("parks a payload parsed to null", async () => {
    const { calls, deliver } = setup(async () => {});
    await deliver(null);
    assert.equal(calls[0][0], "publish");
  });

  it("requeues instead of dropping when parking fails", async () => {
    const { calls, deliver } = setup(async () => {}, { parkingWorks: false });
    await deliver({ ok: false });
    assert.deepEqual(calls.slice(1), [["requeue"], ["pause"]]);
  });

  it("requeues and pauses during a database outage, even on redelivery", async () => {
    const { calls, deliver } = setup(() => Promise.reject(outage()));
    await deliver({ ok: true }, true);
    assert.deepEqual(calls, [["requeue"], ["pause"]]);
  });

  it("retries a deadlock even on redelivery", async () => {
    const { calls, deliver } = setup(() => Promise.reject({ code: "40P01" }));
    const started = Date.now();
    await deliver({ ok: true }, true);
    assert.deepEqual(calls, [["requeue"]]);
    assert.ok(Date.now() - started >= 4900, "after a short delay");
  });

  it("parks a message that fails twice for another reason", async () => {
    const { calls, deliver } = setup(() => Promise.reject(new TypeError("bug")));
    await deliver({ ok: true }, true);
    assert.deepEqual(calls, [
      ["publish", parkingQueue("test.v1"), { "x-parked-reason": "processing error" }],
      ["ack"],
    ]);
  });

  it("handles deliveries concurrently", async () => {
    let running = 0;
    let peak = 0;
    const { deliver } = setup(async () => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setTimeout(resolve, 50));
      running--;
    });
    await Promise.all(Array.from({ length: 10 }, () => deliver({ ok: true })));
    assert.equal(peak, 10);
  });

  it("does not connect again once stopping", async () => {
    const { internals, calls } = setup(async () => {});
    internals.stopping = true;
    await internals.relay();
    assert.deepEqual(calls, []);
  });

  it("refuses two handlers for one queue", () => {
    const { worker, handler } = setup(async () => {});
    worker.register(handler);
    assert.throws(() => worker.register(handler), /already registered/);
  });
});
