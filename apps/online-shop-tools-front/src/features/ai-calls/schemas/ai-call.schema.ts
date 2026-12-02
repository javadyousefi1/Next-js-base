import { PAGE_SIZES } from "@repo/table/search-params";
import { z } from "zod";

/** How one call to the AI provider ended (the backend's `ai_calls.status`). */
export const AI_CALL_STATUSES = [
  "succeeded",
  "moderation_blocked",
  "rejected",
  "rate_limited",
  "quota_exceeded",
  "auth_error",
  "provider_error",
  "network_error",
  "timed_out",
  "invalid_response",
  "error",
] as const;
export const aiCallStatusSchema = z.enum(AI_CALL_STATUSES);
export type AiCallStatus = (typeof AI_CALL_STATUSES)[number];

/** What a call was for: a catalog item (step 1) or a generation (step 2). */
export const AI_REFERENCE_TYPES = ["catalog_item", "generation"] as const;
export type AiReferenceType = (typeof AI_REFERENCE_TYPES)[number];
export const AI_PROVIDERS = ["openai", "stand-in"] as const;

/** USD per 1M tokens the cost was estimated with. */
export type AiPrice = {
  textInput: number;
  imageInput: number;
  cachedInput: number;
  imageOutput: number;
  textOutput: number;
};

/** One row of `ai_calls`: everything sent, received, measured and billed for one call. */
export type AiCall = {
  id: string;
  referenceType: AiReferenceType;
  referenceId: string;
  attempt: number;
  deferral: number;
  provider: string;
  operation: string;
  model: string | null;
  promptVersion: string | null;
  status: AiCallStatus;
  httpStatus: number | null;
  errorType: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  requestId: string | null;
  limiterWaitMs: number;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  providerProcessingMs: number | null;
  inputImages: number;
  inputBytes: number;
  outputBytes: number | null;
  inputTokens: number | null;
  inputTextTokens: number | null;
  inputImageTokens: number | null;
  inputCachedTokens: number | null;
  outputTokens: number | null;
  outputImageTokens: number | null;
  outputTextTokens: number | null;
  totalTokens: number | null;
  costUsd: number | null;
  price: AiPrice | null;
  request: unknown;
  response: unknown;
  responseHeaders: Record<string, string> | null;
  createdAt: string;
};

/** Totals over the current filters (`GET /admin/ai-calls/summary`). */
export type AiUsageSummary = {
  calls: number;
  succeeded: number;
  failed: number;
  costUsd: number;
  unpricedCalls: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  avgDurationMs: number;
  p95DurationMs: number;
  maxDurationMs: number;
  byStatus: { status: AiCallStatus; calls: number }[];
  byModel: {
    provider: string;
    model: string | null;
    calls: number;
    costUsd: number;
    avgDurationMs: number;
  }[];
};

const filterShape = {
  status: aiCallStatusSchema.nullable().catch(null),
  referenceType: z.enum(AI_REFERENCE_TYPES).nullable().catch(null),
  provider: z.enum(AI_PROVIDERS).nullable().catch(null),
  referenceId: z.string().nullable().catch(null),
};

export const aiCallFiltersSchema = z.object(filterShape);
export type AiCallFilters = z.output<typeof aiCallFiltersSchema>;

export const aiCallsListParamsSchema = z.object({
  page: z.number().int().min(1).catch(1),
  pageSize: z.number().int().min(1).max(100).catch(PAGE_SIZES[0]),
  ...filterShape,
});
export type AiCallsListParams = z.output<typeof aiCallsListParamsSchema>;
