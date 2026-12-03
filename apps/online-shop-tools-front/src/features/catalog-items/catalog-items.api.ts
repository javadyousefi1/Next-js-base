import { z } from "zod";

import { paginatedResponse, toBackendPage } from "@/lib/backend-envelope";
import { imageSrc } from "@/lib/image-src";
import { useApiQuery } from "@/lib/query/api-hooks";

import {
  catalogAudienceSchema,
  jobStatusSchema,
  type CatalogItemsListParams,
} from "./schemas/catalog-item.schema";
import { garmentMaterialSchema, garmentTypeSchema } from "./schemas/garment";

/** The ONLY file that knows the backend's admin catalog-items oversight API. */
export const ADMIN_CATALOG_ITEMS_ENDPOINT = "/admin/catalog-items";

/**
 * A catalog item with everything it used — photos, sheet, panels, prompt — as one zip, through
 * `/api/proxy-image` (binary, with the token).
 */
export const catalogItemArchiveHref = (id: string) =>
  imageSrc(`${ADMIN_CATALOG_ITEMS_ENDPOINT}/${id}/download`);

export function toBackendListQuery(params: CatalogItemsListParams) {
  return {
    ...toBackendPage(params),
    status: params.status ?? undefined,
    ownerId: params.ownerId || undefined,
  };
}

const backendCatalogItemSchema = z.object({
  id: z.string(),
  ownerId: z.string(),
  ownerPhone: z.string().nullable(),
  audience: catalogAudienceSchema,
  garmentType: garmentTypeSchema,
  material: garmentMaterialSchema,
  status: jobStatusSchema,
  resultUrl: z.string().nullable(),
  failureReason: z.string().nullable(),
  creditsCharged: z.number().int(),
  createdAt: z.string(),
});

export const catalogItemsListResponse = paginatedResponse(backendCatalogItemSchema);

export const catalogItemsKeys = {
  list: (params: CatalogItemsListParams) => ["catalogItems", "list", params] as const,
};

export const useCatalogItemsListQuery = (params: CatalogItemsListParams) =>
  useApiQuery({
    key: catalogItemsKeys.list(params),
    url: ADMIN_CATALOG_ITEMS_ENDPOINT,
    params: toBackendListQuery(params),
    schema: catalogItemsListResponse,
    keepPrevious: true,
    staleTime: 15_000,
  });
