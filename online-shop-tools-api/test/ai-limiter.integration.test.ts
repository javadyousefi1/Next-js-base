import * as assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { Logger } from "@nestjs/common";
import Redis from "ioredis";

import { AiLimiter, AiUnavailableError } from "../src/ai/ai-limiter.service";
import { CacheService } from "../src/services/cache/cache.service";
import { testConfig } from "./support/test-env";

Logger.overrideLogger(false);

// Uses a key prefix of its own, so it never touches real limiter keys.
const PREFIX = `test:ai-limiter:${process.pid}:`;
const host = process.env.REDIS_HOST || "127.0.0.1";
const port = Number(process.env.REDIS_PORT || 6379);

async function redisAvailable(): Promise<boolean> {
  const probe = new Redis({ host, port, lazyConnect: true, maxRetriesPerRequest: 0 });
  try {
    await probe.connect();
    return (await probe.ping()) === "PONG";
  } catch {
    return false;
  } finally {
    probe.disconnect();
  }
}

describe("AI limiter (Redis)", async () => {
  const skip = (await redisAvailable()) ? false : `Redis is not reachable at ${host}:${port}`;
  let cache: CacheService;

  before(async () => {
    if (skip) return;
    cache = new CacheService(
      testConfig({ "redis.host": host, "redis.port": port, "redis.keyPrefix": PREFIX }),
    );
    cache.onModuleInit();
  });

  after(() => cache?.onModuleDestroy());

  const limiter = (maxConcurrency: number, maxPerMinute: number) =>
    new AiLimiter(cache, testConfig({ ai: { maxConcurrency, maxPerMinute, timeoutMs: 10_000 } }));

  async function reset() {
    await cache.evalScript(
      "return redis.call('DEL', KEYS[1], KEYS[2], KEYS[3])",
      ["ai:slots", "ai:starts", "ai:paused"],
      [],
    );
  }

  /** Resolves with a token, or with "waiting" if no slot comes within `ms`. */
  const within = (promise: Promise<string>, ms: number) =>
    Promise.race([
      promise,
      new Promise<string>((resolve) => setTimeout(() => resolve("waiting"), ms)),
    ]);

  it("never lets more than maxConcurrency calls run, across instances", { skip }, async () => {
    await reset();
    const [a, b] = [limiter(2, 100), limiter(2, 100)]; // two workers sharing Redis
    const first = await a.acquire();
    await b.acquire();
    const third = b.acquire();
    assert.equal(await within(third, 1000), "waiting", "the third call waits");
    await a.release(first);
    assert.notEqual(await within(third, 2000), "waiting", "it starts once a slot is free");
  });

  it("never starts more than maxPerMinute calls in a minute", { skip }, async () => {
    await reset();
    const l = limiter(100, 3);
    for (let i = 0; i < 3; i++) await l.release(await l.acquire());
    assert.equal(await within(l.acquire(), 1500), "waiting");
  });

  it("stops every worker while paused after a 429", { skip }, async () => {
    await reset();
    const l = limiter(100, 100);
    await l.pause(2);
    const started = Date.now();
    await l.release(await l.acquire());
    assert.ok(Date.now() - started >= 1500, "waited for the pause to end");
  });

  it("reports the limiter as unavailable when Redis is down", async () => {
    const down = { evalScript: () => Promise.reject(new Error("connect ECONNREFUSED")) };
    const l = new AiLimiter(down as never, testConfig());
    await assert.rejects(l.acquire(), AiUnavailableError);
  });
});
