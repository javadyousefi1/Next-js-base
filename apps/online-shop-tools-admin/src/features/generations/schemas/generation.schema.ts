import { PAGE_SIZES } from "@repo/table/search-params";
import { z } from "zod";

export const JOB_STATUSES = ["queued", "retrying", "completed", "failed"] as const;
export const jobStatusSchema = z.enum(JOB_STATUSES);

export type Generation = {
  id: string;
  ownerId: string;
  ownerPhone: string | null;
  catalogId: string;
  modelId: string;
  poseId: string;
  backgroundId: string;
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
