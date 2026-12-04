import { setTimeout as delay } from "node:timers/promises";

import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import sharp = require("sharp");

import { MAX_IMAGE_PIXELS } from "../common/helpers/validate-image";
import { AiProvider, OpenAiQuality } from "../config/configuration";
import { CatalogView } from "../modules/catalog/catalog.types";
import { AiRateLimitedError, AiTimeoutError, classifyAiFailure } from "./ai-call-failure";
import { AiCallLog, AiCallRecord } from "./ai-call-log.service";
import { AiLimiter, AiUnavailableError } from "./ai-limiter.service";
import {
  EditImage,
  ImageEditRequest,
  ImageUsage,
  invalidResponse,
  OpenAiImages,
} from "./openai-images.client";
import { billedTokens, estimateCostUsd, priceFor } from "./openai-pricing";
import {
  BASE_EDIT_PROMPT_VERSION,
  baseEditPrompt,
  CATALOG_PROMPT_VERSION,
  CATALOG_SHEET_SIZE,
  catalogPrompt,
  GENERATION_PROMPT_VERSION,
  GENERATION_SIZE,
  generationPrompt,
  LookDescription,
  PromptGarment,
} from "./prompts";
import { editLookStandIn, generateLookStandIn, prepareGarmentStandIn } from "./stand-in-image-ai";

/** Identifies one job run, for logs, the ai_calls record and test faults. */
export interface AiTask {
  id: string;
  attempt: number;
  deferral: number;
}

/** One catalog photo and which side of the garment it shows. */
export interface GarmentPhoto {
  view: CatalogView;
  image: Buffer;
}

/** Everything step 2 sends to the AI. */
export interface LookInputs {
  /** Step 1's result: its three panels (front, back, worn), or the whole sheet for older items. */
  garment: Buffer[];
  /** The model's front, left and right photos. */
  model: Buffer[];
  pose: Buffer;
  background: Buffer;
}

/** What step 2 sends with the `base-edit` strategy, in this order. */
export interface BaseEditInputs {
  /** The model's base photo in the pose (`model_poses`): always the first image. */
  base: Buffer;
  /** The front and worn panels, or the whole sheet for older items. */
  garment: Buffer[];
  background: Buffer;
}

interface OpenAiSettings {
  model: string;
  /** Step 1 (catalog sheet). */
  quality: OpenAiQuality;
  /** Step 2 (final picture). */
  generationQuality: OpenAiQuality;
  moderation: "auto" | "low";
}

/** What a call is, decided before it is made, so even a failed call is recorded in full. */
type PreparedCall = Pick<
  AiCallRecord,
  "provider" | "operation" | "model" | "promptVersion" | "request" | "inputImages" | "inputBytes"
> & { referenceType: string };

/** What a successful call adds to its record. */
type SuccessDetails = Partial<AiCallRecord> & { image: Buffer };

/**
 * Inputs larger than this (longest side, px) are scaled down. Measured with three phone
 * photos: up to 1024 px they cost the same input tokens (2,176), at 1536 px 3,360 — about
 * $0.01 more a sheet for no visible gain.
 */
const MAX_INPUT_EDGE = 1024;

/**
 * The single door to the AI image provider. Every call takes a slot from the
 * shared limiter, is aborted after AI_TIMEOUT_MS, releases its slot, and is
 * recorded in ai_calls (success or failure: tokens, cost, time, headers, errors).
 * Errors mean:
 * - AiUnavailableError: no capacity, limiter down, rate limit, provider or account
 *   problem → defer the job (429 and account problems also pause every worker);
 * - anything else (a timeout, refused photos): this row failed → fail and refund it.
 *
 * With AI_PROVIDER=openai every step calls OpenAI; otherwise Sharp stand-ins answer, free.
 */
@Injectable()
export class AiGateway {
  private readonly logger = new Logger(AiGateway.name);
  /** OpenAI's image settings when AI_PROVIDER=openai; null means the stand-in. */
  private readonly openAiSettings: OpenAiSettings | null;
  private readonly timeoutMs: number;
  private readonly grayscale: boolean;
  private readonly fake: { latencyMs: number; injectFaults: boolean };

  constructor(
    private readonly limiter: AiLimiter,
    config: ConfigService,
    private readonly log: AiCallLog,
    private readonly openai: OpenAiImages,
  ) {
    const ai = config.getOrThrow<{
      provider?: AiProvider;
      openai?: OpenAiSettings;
      timeoutMs: number;
    }>("ai");
    this.openAiSettings = ai.provider === "openai" && ai.openai ? ai.openai : null;
    this.timeoutMs = ai.timeoutMs;
    this.grayscale = config.get<boolean>("catalogGrayscale") ?? false;
    this.fake = config.getOrThrow("fakeAi");
  }

  /** Step 1: one reference sheet (front, back, worn) of a catalog item, from its photos. */
  async prepareGarment(
    task: AiTask,
    photos: GarmentPhoto[],
    garment: PromptGarment,
  ): Promise<Buffer> {
    if (!this.openAiSettings) {
      const images = photos.map(({ image }) => image);
      return this.run(task, standInCall("catalog_item", "catalog.prepare", images), async () => ({
        image: await prepareGarmentStandIn(images, this.grayscale),
      }));
    }
    return this.editImage(task, this.openAiSettings, {
      referenceType: "catalog_item",
      promptVersion: CATALOG_PROMPT_VERSION,
      prompt: catalogPrompt(
        photos.map(({ view }) => view),
        garment,
      ),
      size: CATALOG_SHEET_SIZE,
      images: await Promise.all(photos.map(({ view, image }) => toEditImage(view, image))),
    });
  }

  /** Step 2: the model wearing the garment, in the pose, on the background. */
  async generateLook(task: AiTask, inputs: LookInputs, look: LookDescription): Promise<Buffer> {
    const images = [...inputs.garment, ...inputs.model, inputs.pose, inputs.background];
    if (!this.openAiSettings) {
      return this.run(task, standInCall("generation", "generation.look", images), async () => ({
        image: await generateLookStandIn({ ...inputs, garment: inputs.garment[0] }, this.grayscale),
      }));
    }
    const names = [
      ...inputs.garment.map((_, index) => `garment-${index + 1}`),
      "model-front",
      "model-left",
      "model-right",
      "pose",
      "background",
    ];
    return this.editImage(task, this.openAiSettings, {
      referenceType: "generation",
      promptVersion: GENERATION_PROMPT_VERSION,
      prompt: generationPrompt(look),
      size: GENERATION_SIZE,
      quality: this.openAiSettings.generationQuality,
      images: await Promise.all(images.map((image, index) => toEditImage(names[index], image))),
    });
  }

  /**
   * Step 2, `base-edit` strategy: the model's base photo (already in the pose) with only the
   * clothes and the background changed. 3–4 images instead of `generateLook`'s 6–8.
   */
  async editLook(task: AiTask, inputs: BaseEditInputs, look: LookDescription): Promise<Buffer> {
    const images = [inputs.base, ...inputs.garment, inputs.background];
    if (!this.openAiSettings) {
      return this.run(
        task,
        standInCall("generation", "generation.base-edit", images),
        async () => ({
          image: await editLookStandIn(inputs, this.grayscale),
        }),
      );
    }
    const names = [
      "model-pose",
      ...inputs.garment.map((_, index) => `garment-${index + 1}`),
      "background",
    ];
    return this.editImage(task, this.openAiSettings, {
      referenceType: "generation",
      promptVersion: BASE_EDIT_PROMPT_VERSION,
      prompt: baseEditPrompt(look),
      size: GENERATION_SIZE,
      quality: this.openAiSettings.generationQuality,
      images: await Promise.all(images.map((image, index) => toEditImage(names[index], image))),
    });
  }

  /** One OpenAI image edit, recorded with everything the API answered. */
  private editImage(
    task: AiTask,
    settings: OpenAiSettings,
    input: {
      referenceType: string;
      promptVersion: string;
      prompt: string;
      images: EditImage[];
      /** The output size: each prompt decides its own layout. */
      size: string;
      /** Defaults to step 1's quality. */
      quality?: OpenAiQuality;
    },
  ): Promise<Buffer> {
    const { referenceType, promptVersion, prompt, images, size } = input;
    const request: ImageEditRequest = {
      model: settings.model,
      prompt,
      images,
      quality: input.quality ?? settings.quality,
      size,
      output_format: "webp",
      moderation: settings.moderation,
      n: 1,
    };
    const call: PreparedCall = {
      referenceType,
      provider: "openai",
      operation: "images.edit",
      model: request.model,
      promptVersion,
      request: {
        ...request,
        images: images.map(({ name, type, data, width, height }) => ({
          name,
          type,
          bytes: data.length,
          width,
          height,
        })),
      },
      inputImages: images.length,
      inputBytes: totalBytes(images.map(({ data }) => data)),
    };
    return this.run(task, call, async (signal) => {
      const result = await this.openai.edit(request, signal);
      const image = await asWebp(result.image).catch((error: unknown) => {
        throw invalidResponse(`OpenAI returned an undecodable image: ${String(error)}`, result);
      });
      return {
        image,
        httpStatus: result.httpStatus,
        requestId: result.requestId,
        providerProcessingMs: result.processingMs,
        responseHeaders: result.headers,
        response: result.body,
        outputBytes: image.length,
        ...usageColumns(request.model, result.body.usage),
      };
    });
  }

  private async run(
    task: AiTask,
    call: PreparedCall,
    work: (signal: AbortSignal) => Promise<SuccessDetails>,
  ): Promise<Buffer> {
    const waitStart = Date.now();
    const token = await this.limiter.acquire();
    const limiterWaitMs = Date.now() - waitStart;
    const startedAt = new Date();
    const timing = () => {
      const finishedAt = new Date();
      return {
        limiterWaitMs,
        startedAt,
        finishedAt,
        durationMs: finishedAt.getTime() - startedAt.getTime(),
      };
    };
    const { referenceType, ...callColumns } = call;
    const record = {
      ...emptyRecord(),
      ...callColumns,
      referenceType,
      referenceId: task.id,
      attempt: task.attempt,
      deferral: task.deferral,
    };

    try {
      const { image, ...details } = await withTimeout(this.timeoutMs, async (signal) => {
        await this.simulateProvider(task);
        return work(signal);
      });
      const done = { ...record, ...details, ...timing(), status: "succeeded" as const };
      this.logger.log(
        `${referenceType} ${task.id}: ${call.provider} ${call.model ?? ""} in ${done.durationMs} ms` +
          (done.totalTokens === null ? "" : `, ${done.totalTokens} tokens`) +
          (done.costUsd === null ? "" : `, ~$${done.costUsd}`),
      );
      await this.log.record(done);
      return image;
    } catch (error) {
      const failure = classifyAiFailure(error);
      const { defer, pauseSeconds, reason, ...columns } = failure;
      await this.log.record({ ...record, ...columns, ...timing() });
      if (pauseSeconds) {
        this.logger.warn(`AI ${failure.status}: pausing all workers for ${pauseSeconds}s`);
        await this.limiter.pause(pauseSeconds);
      }
      if (failure.status === "auth_error" || failure.status === "quota_exceeded") {
        this.logger.error(`AI account problem (${failure.status}): ${failure.errorMessage}`);
      }
      throw defer ? new AiUnavailableError(reason) : new Error(reason);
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

/** The token and cost columns of a record, from the API's `usage`. */
export function usageColumns(model: string, usage: ImageUsage | undefined) {
  const price = priceFor(model);
  if (!usage) return { price };
  const billed = billedTokens(usage);
  return {
    inputTokens: usage.input_tokens,
    inputTextTokens: billed.textInput,
    inputImageTokens: billed.imageInput,
    inputCachedTokens: billed.cachedInput,
    outputTokens: usage.output_tokens,
    outputImageTokens: billed.imageOutput,
    outputTextTokens: billed.textOutput,
    totalTokens: usage.total_tokens,
    costUsd: estimateCostUsd(model, usage),
    price,
  };
}

function standInCall(referenceType: string, operation: string, images: Buffer[]): PreparedCall {
  return {
    referenceType,
    provider: "stand-in",
    operation,
    model: null,
    promptVersion: null,
    request: { images: images.map((image) => ({ bytes: image.length })) },
    inputImages: images.length,
    inputBytes: totalBytes(images),
  };
}

function totalBytes(buffers: Buffer[]): number {
  return buffers.reduce((sum, buffer) => sum + buffer.length, 0);
}

/** Every optional column empty, so a record always has all of them. */
function emptyRecord() {
  return {
    httpStatus: null,
    errorType: null,
    errorCode: null,
    errorMessage: null,
    requestId: null,
    providerProcessingMs: null,
    outputBytes: null,
    inputTokens: null,
    inputTextTokens: null,
    inputImageTokens: null,
    inputCachedTokens: null,
    outputTokens: null,
    outputImageTokens: null,
    outputTextTokens: null,
    totalTokens: null,
    costUsd: null,
    price: null,
    response: null,
    responseHeaders: null,
  };
}

/** Upright (EXIF), at most MAX_INPUT_EDGE px, JPEG: a format the API accepts, with fewer tokens. */
async function toEditImage(name: string, image: Buffer): Promise<EditImage> {
  const { data, info } = await sharp(image, {
    failOn: "warning",
    limitInputPixels: MAX_IMAGE_PIXELS,
  })
    .rotate()
    .resize({
      width: MAX_INPUT_EDGE,
      height: MAX_INPUT_EDGE,
      fit: "inside",
      withoutEnlargement: true,
    })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 90 })
    .toBuffer({ resolveWithObject: true });
  return {
    name: `${name}.jpg`,
    type: "image/jpeg",
    data,
    width: info.width,
    height: info.height,
  };
}

/** Results are stored as WebP. Also proves the bytes are an image. */
async function asWebp(image: Buffer): Promise<Buffer> {
  const { format } = await sharp(image, { limitInputPixels: MAX_IMAGE_PIXELS }).metadata();
  return format === "webp" ? image : sharp(image).webp({ quality: 90 }).toBuffer();
}

/** Runs `work` with a signal that aborts after `ms`; rejects with AiTimeoutError then. */
function withTimeout<T>(ms: number, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new AiTimeoutError(ms);
      controller.abort(error);
      reject(error);
    }, ms);
  });
  return Promise.race([work(controller.signal), timeout]).finally(() => clearTimeout(timer));
}
