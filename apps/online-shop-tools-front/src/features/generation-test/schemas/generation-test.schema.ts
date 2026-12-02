import { z } from "zod";

import type { CatalogItem } from "@/features/catalog-items/schemas/catalog-item.schema";

/** The test form: one completed catalog item, one model, one pose and one background. */
export const generationTestInputSchema = z.object({
  catalogId: z.string({ error: "catalogRequired" }),
  modelId: z.string({ error: "modelRequired" }),
  poseId: z.string({ error: "poseRequired" }),
  backgroundId: z.string({ error: "backgroundRequired" }),
});
export type GenerationTestInput = z.infer<typeof generationTestInputSchema>;

/** One test generation as the admin follows it: status, result and its AI totals. */
export type GenerationTestItem = {
  id: string;
  status: CatalogItem["status"];
  resultUrl: string | null;
  failureReason: string | null;
  createdAt: string;
  aiCalls: number;
  aiCostUsd: number;
  aiDurationMs: number;
};
