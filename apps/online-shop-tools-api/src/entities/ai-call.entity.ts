import { Check, Column, CreateDateColumn, Entity, Index, PrimaryColumn } from "typeorm";

import { ImageModelPrice } from "../ai/openai-pricing";

/** How one call to the AI provider ended. */
export const AI_CALL_STATUSES = [
  "succeeded",
  /** The provider's safety system refused the input or the output. */
  "moderation_blocked",
  /** Any other 4xx about this request (bad image, bad parameter). */
  "rejected",
  /** 429: too many requests; every worker pauses. */
  "rate_limited",
  /** 429 insufficient_quota: the account is out of money or over its monthly cap. */
  "quota_exceeded",
  /** 401/403/404: wrong key, unverified organization, unknown model, refused country. */
  "auth_error",
  /** 5xx from the provider. */
  "provider_error",
  /** No answer at all (DNS, TLS, reset connection). */
  "network_error",
  /** Cut off after AI_TIMEOUT_MS. The provider may still bill it. */
  "timed_out",
  /** 2xx without a usable image. */
  "invalid_response",
  /** The stand-in or our own code failed (e.g. an undecodable photo). */
  "error",
] as const;
export type AiCallStatus = (typeof AI_CALL_STATUSES)[number];

/**
 * One call to the AI provider, successful or not: what was sent, what came back,
 * how long it took and what it cost. Written by AiGateway after every call, so
 * every paid image (and every failure) is accounted for. Never updated.
 */
@Entity("ai_calls")
@Check(
  "ai_calls_status_check",
  `status IN (${AI_CALL_STATUSES.map((status) => `'${status}'`).join(", ")})`,
)
@Index("ai_calls_reference_idx", ["referenceType", "referenceId"])
// Declared in the migration (descending).
@Index("ai_calls_created_idx", { synchronize: false })
export class AiCall {
  @PrimaryColumn({ type: "uuid", primaryKeyConstraintName: "ai_calls_pkey" })
  id: string;

  /** What the call was for, as in the wallet ledger: `catalog_item` or `generation`. */
  @Column({ name: "reference_type", type: "varchar", length: 30 })
  referenceType: string;

  @Column({ name: "reference_id", type: "uuid" })
  referenceId: string;

  /** The job message that made the call. */
  @Column({ type: "integer" })
  attempt: number;

  @Column({ type: "integer" })
  deferral: number;

  /** `openai` or `stand-in`. */
  @Column({ type: "varchar", length: 20 })
  provider: string;

  /** Like `images.edit`. */
  @Column({ type: "varchar", length: 40 })
  operation: string;

  @Column({ type: "varchar", length: 80, nullable: true })
  model: string | null;

  @Column({ name: "prompt_version", type: "varchar", length: 40, nullable: true })
  promptVersion: string | null;

  @Column({ type: "varchar", length: 20 })
  status: AiCallStatus;

  @Column({ name: "http_status", type: "integer", nullable: true })
  httpStatus: number | null;

  @Column({ name: "error_type", type: "varchar", length: 80, nullable: true })
  errorType: string | null;

  @Column({ name: "error_code", type: "varchar", length: 80, nullable: true })
  errorCode: string | null;

  @Column({ name: "error_message", type: "text", nullable: true })
  errorMessage: string | null;

  /** The provider's `x-request-id`, for support tickets. */
  @Column({ name: "request_id", type: "varchar", length: 120, nullable: true })
  requestId: string | null;

  /** Time spent waiting for a slot of the shared limiter before the call. */
  @Column({ name: "limiter_wait_ms", type: "integer" })
  limiterWaitMs: number;

  @Column({ name: "started_at", type: "timestamptz" })
  startedAt: Date;

  @Column({ name: "finished_at", type: "timestamptz" })
  finishedAt: Date;

  /** Wall-clock time of the call, as we measured it. */
  @Column({ name: "duration_ms", type: "integer" })
  durationMs: number;

  /** `openai-processing-ms`: the time the provider says it spent. */
  @Column({ name: "provider_processing_ms", type: "integer", nullable: true })
  providerProcessingMs: number | null;

  @Column({ name: "input_images", type: "integer" })
  inputImages: number;

  /** Total size of the input images as sent. */
  @Column({ name: "input_bytes", type: "integer" })
  inputBytes: number;

  @Column({ name: "output_bytes", type: "integer", nullable: true })
  outputBytes: number | null;

  @Column({ name: "input_tokens", type: "integer", nullable: true })
  inputTokens: number | null;

  @Column({ name: "input_text_tokens", type: "integer", nullable: true })
  inputTextTokens: number | null;

  @Column({ name: "input_image_tokens", type: "integer", nullable: true })
  inputImageTokens: number | null;

  @Column({ name: "input_cached_tokens", type: "integer", nullable: true })
  inputCachedTokens: number | null;

  @Column({ name: "output_tokens", type: "integer", nullable: true })
  outputTokens: number | null;

  @Column({ name: "output_image_tokens", type: "integer", nullable: true })
  outputImageTokens: number | null;

  @Column({ name: "output_text_tokens", type: "integer", nullable: true })
  outputTextTokens: number | null;

  @Column({ name: "total_tokens", type: "integer", nullable: true })
  totalTokens: number | null;

  /** Estimated from the tokens and `price`; null when the model has no known price. */
  @Column({
    name: "cost_usd",
    type: "numeric",
    precision: 12,
    scale: 6,
    nullable: true,
    transformer: {
      to: (value: number | null) => value,
      from: (value: string | null) => (value === null ? null : Number(value)),
    },
  })
  costUsd: number | null;

  /** USD per 1M tokens used for `cost_usd`, so it can be recomputed if prices were wrong. */
  @Column({ type: "jsonb", nullable: true })
  price: ImageModelPrice | null;

  /** Every parameter sent, the full prompt included; images as name, type and size only. */
  @Column({ type: "jsonb" })
  request: Record<string, unknown>;

  /** The whole response body (images replaced by their size) or the error body. */
  @Column({ type: "jsonb", nullable: true })
  response: unknown;

  /** `x-ratelimit-*`, `openai-*`, `x-request-id` and `retry-after` headers. */
  @Column({ name: "response_headers", type: "jsonb", nullable: true })
  responseHeaders: Record<string, string> | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
