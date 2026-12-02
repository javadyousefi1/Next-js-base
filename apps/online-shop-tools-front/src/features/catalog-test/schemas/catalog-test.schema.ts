import { z } from "zod";

import {
  catalogAudienceSchema,
  type CatalogItem,
} from "@/features/catalog-items/schemas/catalog-item.schema";
import { GARMENT_MATERIALS, GARMENT_TYPE_KEYS } from "@/features/catalog-items/schemas/garment";
import type { Color } from "@/features/colors/colors.api";

export const CATALOG_VIEWS = ["front", "back", "worn"] as const;
export type CatalogView = (typeof CATALOG_VIEWS)[number];
export type CatalogAudience = CatalogItem["audience"];

/** The test form: audience, garment type, material and color, and at least one of the three photos. */
export const catalogTestInputSchema = z
  .object({
    audience: catalogAudienceSchema,
    garmentType: z.enum(GARMENT_TYPE_KEYS, { error: "garmentTypeRequired" }),
    material: z.enum(GARMENT_MATERIALS, { error: "materialRequired" }),
    /** A key from the backend's color list. */
    color: z.string({ error: "colorRequired" }),
    front: z.instanceof(File).nullable(),
    back: z.instanceof(File).nullable(),
    worn: z.instanceof(File).nullable(),
  })
  .refine((input) => Boolean(input.front || input.back || input.worn), {
    error: "imageRequired",
    path: ["photos"],
    // Report missing photos together with the other fields' problems, not only after them.
    when: () => true,
  });
export type CatalogTestInput = z.infer<typeof catalogTestInputSchema>;

/** One test item as the admin follows it: status, result, originals and its AI totals. */
export type CatalogTestItem = {
  id: string;
  audience: CatalogAudience;
  garmentType: CatalogItem["garmentType"];
  material: CatalogItem["material"];
  color: Color | null;
  status: CatalogItem["status"];
  resultUrl: string | null;
  failureReason: string | null;
  createdAt: string;
  originals: { view: CatalogView; url: string }[];
  /** The result sheet cut into its three panels; empty until completed (and for older items). */
  panels: { view: CatalogView; url: string }[];
  aiCalls: number;
  aiCostUsd: number;
  aiDurationMs: number;
};

/** Still waiting for the worker: keep polling. */
export function isPending(status: CatalogTestItem["status"]): boolean {
  return status === "queued" || status === "retrying";
}
