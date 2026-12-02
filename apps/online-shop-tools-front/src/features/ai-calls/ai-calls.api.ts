import { z } from "zod";

import { envelope, paginatedResponse, toBackendPage } from "@/lib/backend-envelope";
import { useApiQuery } from "@/lib/query/api-hooks";

import {
  AI_REFERENCE_TYPES,
  aiCallStatusSchema,
  type AiCall,
  type AiCallFilters,
  type AiCallsListParams,
  type AiUsageSummary,
} from "./schemas/ai-call.schema";

/** The ONLY file that knows the backend's AI usage API (`ai_calls`, admin only). */
export const AI_CALLS_ENDPOINT = "/admin/ai-calls";
export const AI_CALLS_SUMMARY_ENDPOINT = "/admin/ai-calls/summary";

/** Empty filters are left out of the query string. */
export function toBackendFilters({ status, referenceType, provider, referenceId }: AiCallFilters) {
  return {
    status: status ?? undefined,
    referenceType: referenceType ?? undefined,
    provider: provider ?? undefined,
    referenceId: referenceId?.trim() || undefined,
  };
}

const nullableInt = z.number().int().nullable();

const backendAiCallSchema = z.object({
  id: z.string(),
  referenceType: z.enum(AI_REFERENCE_TYPES),
  referenceId: z.string(),
  attempt: z.number().int(),
  deferral: z.number().int(),
  provider: z.string(),
  operation: z.string(),
  model: z.string().nullable(),
  promptVersion: z.string().nullable(),
  status: aiCallStatusSchema,
  httpStatus: nullableInt,
  errorType: z.string().nullable(),
  errorCode: z.string().nullable(),
  errorMessage: z.string().nullable(),
  requestId: z.string().nullable(),
  limiterWaitMs: z.number().int(),
  startedAt: z.string(),
  finishedAt: z.string(),
  durationMs: z.number().int(),
  providerProcessingMs: nullableInt,
  inputImages: z.number().int(),
  inputBytes: z.number().int(),
  outputBytes: nullableInt,
  inputTokens: nullableInt,
  inputTextTokens: nullableInt,
  inputImageTokens: nullableInt,
  inputCachedTokens: nullableInt,
  outputTokens: nullableInt,
  outputImageTokens: nullableInt,
  outputTextTokens: nullableInt,
  totalTokens: nullableInt,
  costUsd: z.number().nullable(),
  price: z
    .object({
      textInput: z.number(),
      imageInput: z.number(),
      cachedInput: z.number(),
      imageOutput: z.number(),
      textOutput: z.number(),
    })
    .nullable(),
  request: z.unknown(),
  response: z.unknown(),
  responseHeaders: z.record(z.string(), z.string()).nullable(),
  createdAt: z.string(),
}) satisfies z.ZodType<AiCall>;

export const aiCallsListResponse = paginatedResponse(backendAiCallSchema);

export const aiUsageSummaryResponse = envelope(
  z.object({
    calls: z.number(),
    succeeded: z.number(),
    failed: z.number(),
    costUsd: z.number(),
    unpricedCalls: z.number(),
    inputTokens: z.number(),
    outputTokens: z.number(),
    totalTokens: z.number(),
    avgDurationMs: z.number(),
    p95DurationMs: z.number(),
    maxDurationMs: z.number(),
    byStatus: z.array(z.object({ status: aiCallStatusSchema, calls: z.number() })),
    byModel: z.array(
      z.object({
        provider: z.string(),
        model: z.string().nullable(),
        calls: z.number(),
        costUsd: z.number(),
        avgDurationMs: z.number(),
      }),
    ),
  }) satisfies z.ZodType<AiUsageSummary>,
);

export const aiCallsKeys = {
  all: ["aiCalls"] as const,
  list: (params: AiCallsListParams) => ["aiCalls", "list", params] as const,
  summary: (filters: AiCallFilters) => ["aiCalls", "summary", filters] as const,
};

export const useAiCallsListQuery = (params: AiCallsListParams, enabled = true) =>
  useApiQuery({
    key: aiCallsKeys.list(params),
    url: AI_CALLS_ENDPOINT,
    params: { ...toBackendPage(params), ...toBackendFilters(params) },
    schema: aiCallsListResponse,
    keepPrevious: true,
    staleTime: 10_000,
    enabled,
  });

export const useAiUsageSummaryQuery = (filters: AiCallFilters) =>
  useApiQuery({
    key: aiCallsKeys.summary(filters),
    url: AI_CALLS_SUMMARY_ENDPOINT,
    params: toBackendFilters(filters),
    schema: aiUsageSummaryResponse,
    keepPrevious: true,
    staleTime: 10_000,
  });
