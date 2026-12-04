import { z } from "zod";

import { jobStatusSchema } from "@/features/catalog-items/schemas/catalog-item.schema";
import { generationStrategySchema } from "@/features/generations/schemas/generation.schema";
import { envelope } from "@/lib/backend-envelope";
import { useApiMutation, useApiQuery } from "@/lib/query/api-hooks";

import type { GenerationTestInput, GenerationTestItem } from "./schemas/generation-test.schema";

/**
 * The ONLY file that knows the backend's admin generation test API: `POST /admin/generations/test`
 * (free — no credits; any seller's completed catalog item and any model) and
 * `GET /admin/generations/:id`.
 */
export const GENERATION_TEST_ENDPOINT = "/admin/generations/test";
export const ADMIN_GENERATION_ENDPOINT = (id: string) => `/admin/generations/${id}`;

const createdResponse = envelope(z.object({ id: z.string() }));

const backendItemSchema = z
  .object({
    id: z.string(),
    status: jobStatusSchema,
    strategy: generationStrategySchema,
    resultUrl: z.string().nullable(),
    failureReason: z.string().nullable(),
    createdAt: z.string(),
    aiCalls: z.number(),
    aiCostUsd: z.number(),
    aiDurationMs: z.number(),
  })
  .transform((item): GenerationTestItem => item);

export const generationTestItemResponse = envelope(backendItemSchema);

export const generationTestKeys = {
  all: ["generationTest"] as const,
  item: (id: string) => ["generationTest", "item", id] as const,
};

export const useGenerationTestItemQuery = (id: string | null) =>
  useApiQuery({
    key: generationTestKeys.item(id ?? ""),
    url: ADMIN_GENERATION_ENDPOINT(id ?? ""),
    schema: generationTestItemResponse,
    enabled: Boolean(id),
  });

export const useCreateGenerationTestMutation = () =>
  useApiMutation({
    method: "POST",
    url: GENERATION_TEST_ENDPOINT,
    body: (input: GenerationTestInput) => input,
    schema: createdResponse,
    invalidates: [generationTestKeys.all],
    silent: true,
  });
