import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { CacheService } from "../services/cache/cache.service";

/** The AI provider cannot take the call now; the job should be deferred, not failed. */
export class AiUnavailableError extends Error {
  override name = "AiUnavailableError";
}

const SLOTS_KEY = "ai:slots"; // calls in flight: token → lease expiry (ms)
const STARTS_KEY = "ai:starts"; // calls started in the last minute: token → start time (ms)
const PAUSE_KEY = "ai:paused"; // set while the provider asked us to slow down
/** Give up waiting for a free slot after this long; the job is then deferred. */
const MAX_WAIT_MS = 60_000;

/**
 * Atomically takes a slot if the provider is not paused, fewer than `maxConcurrency`
 * calls are in flight and fewer than `maxPerMinute` started in the last minute.
 * Uses the Redis clock so every worker agrees. Leases expire, so a slot held by a
 * worker that died frees itself.
 */
const ACQUIRE = `
  if redis.call('EXISTS', KEYS[3]) == 1 then return 0 end
  local time = redis.call('TIME')
  local now = tonumber(time[1]) * 1000 + math.floor(tonumber(time[2]) / 1000)
  redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now)
  redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', now - 60000)
  if redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[3]) then return 0 end
  if redis.call('ZCARD', KEYS[2]) >= tonumber(ARGV[4]) then return 0 end
  redis.call('ZADD', KEYS[1], now + tonumber(ARGV[2]), ARGV[1])
  redis.call('ZADD', KEYS[2], now, ARGV[1])
  redis.call('PEXPIRE', KEYS[1], tonumber(ARGV[2]))
  redis.call('PEXPIRE', KEYS[2], 60000)
  return 1
`;

/**
 * Shared limits for calls to the AI provider, across every worker: concurrency,
 * calls per minute, and a pause all workers respect after a 429. The provider's
 * limits apply to our account as a whole, so a per-worker limit is not enough.
 */
@Injectable()
export class AiLimiter {
  private readonly maxConcurrency: number;
  private readonly maxPerMinute: number;
  private readonly leaseMs: number;

  constructor(
    private readonly cache: CacheService,
    config: ConfigService,
  ) {
    const ai = config.getOrThrow<{
      maxConcurrency: number;
      maxPerMinute: number;
      timeoutMs: number;
    }>("ai");
    this.maxConcurrency = ai.maxConcurrency;
    this.maxPerMinute = ai.maxPerMinute;
    // A slot outlives the call's timeout a little, so it is never freed while the call runs.
    this.leaseMs = ai.timeoutMs + 10_000;
  }

  /**
   * Waits for a free slot and returns its token. Throws AiUnavailableError if
   * Redis is unreachable or no slot frees up within a minute.
   */
  async acquire(): Promise<string> {
    const token = randomUUID();
    const giveUpAt = Date.now() + MAX_WAIT_MS;
    while (Date.now() < giveUpAt) {
      let taken: unknown;
      try {
        taken = await this.cache.evalScript(
          ACQUIRE,
          [SLOTS_KEY, STARTS_KEY, PAUSE_KEY],
          [token, this.leaseMs, this.maxConcurrency, this.maxPerMinute],
        );
      } catch {
        throw new AiUnavailableError("AI limiter unavailable (Redis)");
      }
      if (taken === 1) return token;
      await delay(250 + Math.random() * 500);
    }
    throw new AiUnavailableError("No AI capacity within a minute");
  }

  /** Frees the slot. Best effort: an unreleased slot expires with its lease. */
  async release(token: string): Promise<void> {
    await this.cache
      .evalScript("return redis.call('ZREM', KEYS[1], ARGV[1])", [SLOTS_KEY], [token])
      .catch(() => undefined);
  }

  /** Stops every worker from calling the provider for `seconds` (after a 429). */
  async pause(seconds: number): Promise<void> {
    await this.cache
      .evalScript(
        "return redis.call('SET', KEYS[1], '1', 'PX', ARGV[1])",
        [PAUSE_KEY],
        [seconds * 1000],
      )
      .catch(() => undefined);
  }
}
