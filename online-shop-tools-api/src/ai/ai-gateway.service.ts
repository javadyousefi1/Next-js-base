import { setTimeout as delay } from "node:timers/promises";

import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { AiLimiter, AiUnavailableError } from "./ai-limiter.service";
import { generateLookStandIn, prepareGarmentStandIn } from "./stand-in-image-ai";

/** Identifies one job run, for logs and test faults. */
export interface AiTask {
  id: string;
  attempt: number;
  deferral: number;
}

/** Everything step 2 sends to the AI. */
export interface LookInputs {
  /** The prepared garment image from step 1. */
  garment: Buffer;
  /** The model's front, left and right photos. */
  model: Buffer[];
  pose: Buffer;
  background: Buffer;
}

/** The provider asked us to slow down (HTTP 429). */
class AiRateLimitedError extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super(`AI provider rate limited, retry after ${retryAfterSeconds}s`);
  }
}

/**
 * The single door to the AI image provider. Every call takes a slot from the
 * shared limiter, is cut off after AI_TIMEOUT_MS, and releases its slot. On a 429
 * every worker pauses together. Errors mean:
 * - AiUnavailableError: no capacity, limiter down or rate limited → defer the job;
 * - anything else (including a timeout): this job's inputs or generation failed → retry it.
 *
 * Until the real provider is connected, Sharp stand-ins produce the images. The
 * prompts will live here too.
 */
@Injectable()
export class AiGateway {
  private readonly logger = new Logger(AiGateway.name);
  private readonly timeoutMs: number;
  private readonly grayscale: boolean;
  private readonly fake: { latencyMs: number; injectFaults: boolean };

  constructor(
    private readonly limiter: AiLimiter,
    config: ConfigService,
  ) {
    this.timeoutMs = config.getOrThrow<{ timeoutMs: number }>("ai").timeoutMs;
    this.grayscale = config.get<boolean>("catalogGrayscale") ?? false;
    this.fake = config.getOrThrow("fakeAi");
  }

  /** Step 1: clean and arrange a catalog item's photos (front, back, worn) into one garment image. */
  prepareGarment(task: AiTask, photos: Buffer[]): Promise<Buffer> {
    return this.call(task, () => prepareGarmentStandIn(photos, this.grayscale));
  }

  /** Step 2: the model wearing the garment, in the pose, on the background. */
  generateLook(task: AiTask, inputs: LookInputs): Promise<Buffer> {
    return this.call(task, () => generateLookStandIn(inputs, this.grayscale));
  }

  private async call(task: AiTask, work: () => Promise<Buffer>): Promise<Buffer> {
    const token = await this.limiter.acquire();
    try {
      await this.simulateProvider(task);
      return await withTimeout(work(), this.timeoutMs);
    } catch (error) {
      if (error instanceof AiRateLimitedError) {
        this.logger.warn(`AI rate limited, pausing all workers for ${error.retryAfterSeconds}s`);
        await this.limiter.pause(error.retryAfterSeconds);
        throw new AiUnavailableError(error.message);
      }
      throw error;
    } finally {
      await this.limiter.release(token);
    }
  }

  /** Test only (FAKE_AI_*): act like a slow, unreliable provider. */
  private async simulateProvider(task: AiTask) {
    if (this.fake.latencyMs > 0) {
      await delay(this.fake.latencyMs / 2 + Math.random() * (this.fake.latencyMs / 2));
    }
    if (!this.fake.injectFaults) return;
    const fault = simulatedFault(task);
    if (fault === "rate limited") throw new AiRateLimitedError(5);
    if (fault) throw new Error(`Injected fault: ${fault}`);
  }
}

/**
 * Deterministic test faults, so a test knows each row's expected outcome from its ID:
 * - "0…", "1…", "2…" (3 in 16) fail on attempt 1: the row ends `failed` (no retries);
 * - "3…" (1 in 16) get a 429 the first time: deferred, then completed;
 * - everything else succeeds.
 */
export function simulatedFault({ id, attempt, deferral }: AiTask): string | undefined {
  const bucket = id[0];
  if (bucket === "0") return "this row always fails";
  if ((bucket === "1" || bucket === "2") && attempt === 1) return "the first attempt fails";
  if (bucket === "3" && deferral === 0) return "rate limited";
  return undefined;
}

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`AI call timed out after ${ms} ms`)), ms);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}
