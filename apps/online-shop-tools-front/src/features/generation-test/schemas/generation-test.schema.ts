import { z } from "zod";

import type { CatalogItem } from "@/features/catalog-items/schemas/catalog-item.schema";
import {
  GENERATION_STRATEGIES,
  type GenerationStrategy,
} from "@/features/generations/schemas/generation.schema";

/**
 * The test form: one completed catalog item, one model, one pose and one background, and the
 * strategy (`base-edit` also needs the model's base photo in the pose; the backend checks it).
 */
export const generationTestInputSchema = z.object({
  catalogId: z.string({ error: "catalogRequired" }),
  modelId: z.string({ error: "modelRequired" }),
  poseId: z.string({ error: "poseRequired" }),
  backgroundId: z.string({ error: "backgroundRequired" }),
  strategy: z.enum(GENERATION_STRATEGIES),
});
export type GenerationTestInput = z.infer<typeof generationTestInputSchema>;

/** One test generation as the admin follows it: status, result and its AI totals. */
export type GenerationTestItem = {
  id: string;
  status: CatalogItem["status"];
  strategy: GenerationStrategy;
  resultUrl: string | null;
  failureReason: string | null;
  createdAt: string;
  aiCalls: number;
  aiCostUsd: number;
  aiDurationMs: number;
};
