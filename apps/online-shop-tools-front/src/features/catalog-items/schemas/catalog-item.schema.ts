import { PAGE_SIZES } from "@repo/table/search-params";
import { z } from "zod";

import type { GarmentMaterial, GarmentType } from "./garment";

export const JOB_STATUSES = ["queued", "retrying", "completed", "failed"] as const;
export const jobStatusSchema = z.enum(JOB_STATUSES);

export const CATALOG_AUDIENCES = ["women", "men", "girls", "boys"] as const;
export const catalogAudienceSchema = z.enum(CATALOG_AUDIENCES);

export type CatalogItem = {
  id: string;
  ownerId: string;
  ownerPhone: string | null;
  audience: (typeof CATALOG_AUDIENCES)[number];
  /** Null only on items created before garment types existed. */
  garmentType: GarmentType | null;
  material: GarmentMaterial | null;
  status: (typeof JOB_STATUSES)[number];
  resultUrl: string | null;
  failureReason: string | null;
  creditsCharged: number;
  createdAt: string;
};

export const catalogItemsListParamsSchema = z.object({
  page: z.number().int().min(1).catch(1),
  pageSize: z.number().int().min(1).max(100).catch(PAGE_SIZES[0]),
  status: jobStatusSchema.nullable().catch(null),
  ownerId: z.string().nullable().catch(null),
});
export type CatalogItemsListParams = z.output<typeof catalogItemsListParamsSchema>;
