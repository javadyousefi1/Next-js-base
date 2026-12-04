import { PAGE_SIZES } from "@repo/table/search-params";
import { z } from "zod";

export const JOB_STATUSES = ["queued", "retrying", "completed", "failed"] as const;
export const jobStatusSchema = z.enum(JOB_STATUSES);

/**
 * How the picture is made: `full-generation` (from every input) or `base-edit` (the model's base
 * photo in the pose with only the clothes and the background changed). Unknown → the old one.
 */
export const GENERATION_STRATEGIES = ["full-generation", "base-edit"] as const;
export type GenerationStrategy = (typeof GENERATION_STRATEGIES)[number];
export const generationStrategySchema = z.enum(GENERATION_STRATEGIES).catch("full-generation");

export type Generation = {
  id: string;
  ownerId: string;
  ownerPhone: string | null;
  catalogId: string;
  modelId: string;
  poseId: string;
  backgroundId: string;
  strategy: GenerationStrategy;
  status: (typeof JOB_STATUSES)[number];
  resultUrl: string | null;
  failureReason: string | null;
  creditsCharged: number;
  createdAt: string;
};

export const generationsListParamsSchema = z.object({
  page: z.number().int().min(1).catch(1),
  pageSize: z.number().int().min(1).max(100).catch(PAGE_SIZES[0]),
  status: jobStatusSchema.nullable().catch(null),
  ownerId: z.string().nullable().catch(null),
});
export type GenerationsListParams = z.output<typeof generationsListParamsSchema>;
