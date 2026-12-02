import { z } from "zod";

import {
  CATALOG_AUDIENCES,
  type JOB_STATUSES,
} from "@/features/catalog-items/schemas/catalog-item.schema";

export const CATALOG_VIEWS = ["front", "back", "worn"] as const;
export type CatalogView = (typeof CATALOG_VIEWS)[number];
export type CatalogAudience = (typeof CATALOG_AUDIENCES)[number];

/** The test form: an audience and at least one of the three photos. */
export const catalogTestInputSchema = z
  .object({
    audience: z.enum(CATALOG_AUDIENCES),
    front: z.instanceof(File).nullable(),
    back: z.instanceof(File).nullable(),
    worn: z.instanceof(File).nullable(),
  })
  .refine((input) => Boolean(input.front || input.back || input.worn), {
    error: "imageRequired",
  });
export type CatalogTestInput = z.infer<typeof catalogTestInputSchema>;

/** One test item as the admin follows it: status, result, originals and its AI totals. */
export type CatalogTestItem = {
  id: string;
  audience: CatalogAudience;
  status: (typeof JOB_STATUSES)[number];
  resultUrl: string | null;
  failureReason: string | null;
  createdAt: string;
  originals: { view: CatalogView; url: string }[];
  aiCalls: number;
  aiCostUsd: number;
  aiDurationMs: number;
};

/** Still waiting for the worker: keep polling. */
export function isPending(status: CatalogTestItem["status"]): boolean {
  return status === "queued" || status === "retrying";
}
