import { z } from "zod";

import { API_ROUTES } from "@/config/routes";
import {
  catalogAudienceSchema,
  jobStatusSchema,
} from "@/features/catalog-items/schemas/catalog-item.schema";
import { garmentMaterialSchema, garmentTypeSchema } from "@/features/catalog-items/schemas/garment";
import { colorSchema } from "@/features/colors/colors.api";
import { envelope } from "@/lib/backend-envelope";
import { bffClient } from "@/lib/http/client";
import { useApiMutation, useApiQuery } from "@/lib/query/api-hooks";

import {
  CATALOG_VIEWS,
  type CatalogTestInput,
  type CatalogTestItem,
} from "./schemas/catalog-test.schema";

/**
 * The ONLY file that knows the backend's admin catalog test API: `POST /admin/catalog-items/test`
 * (multipart, through the BFF upload route; free — no credits) and `GET /admin/catalog-items/:id`.
 */
export const CATALOG_TEST_ENDPOINT = "/admin/catalog-items/test";
export const ADMIN_CATALOG_ITEM_ENDPOINT = (id: string) => `/admin/catalog-items/${id}`;

function toUploadForm({
  audience,
  garmentType,
  material,
  color,
  ...photos
}: CatalogTestInput): FormData {
  const form = new FormData();
  form.append("endpoint", CATALOG_TEST_ENDPOINT);
  form.append("audience", audience);
  form.append("garmentType", garmentType);
  form.append("material", material);
  form.append("color", color);
  for (const view of CATALOG_VIEWS) {
    const file = photos[view];
    if (file) form.append(view, file, file.name);
  }
  return form;
}

const createdResponse = envelope(z.object({ id: z.string() }));

const backendItemSchema = z
  .object({
    id: z.string(),
    audience: catalogAudienceSchema,
    garmentType: garmentTypeSchema,
    material: garmentMaterialSchema,
    color: colorSchema.nullable(),
    status: jobStatusSchema,
    resultUrl: z.string().nullable(),
    failureReason: z.string().nullable(),
    createdAt: z.string(),
    images: z.array(z.object({ view: z.enum(CATALOG_VIEWS), originalUrl: z.string() })),
    panels: z.object({ front: z.string(), back: z.string(), worn: z.string() }).nullable(),
    aiCalls: z.number(),
    aiCostUsd: z.number(),
    aiDurationMs: z.number(),
  })
  .transform(({ images, panels, ...item }): CatalogTestItem => ({
    ...item,
    originals: images.map(({ view, originalUrl }) => ({ view, url: originalUrl })),
    panels: panels ? CATALOG_VIEWS.map((view) => ({ view, url: panels[view] })) : [],
  }));

export const catalogTestItemResponse = envelope(backendItemSchema);

export const catalogTestKeys = {
  all: ["catalogTest"] as const,
  item: (id: string) => ["catalogTest", "item", id] as const,
};

export const useCatalogTestItemQuery = (id: string | null) =>
  useApiQuery({
    key: catalogTestKeys.item(id ?? ""),
    url: ADMIN_CATALOG_ITEM_ENDPOINT(id ?? ""),
    schema: catalogTestItemResponse,
    enabled: Boolean(id),
  });

export const useCreateCatalogTestMutation = () =>
  useApiMutation({
    client: bffClient,
    method: "POST",
    url: API_ROUTES.upload,
    body: toUploadForm,
    schema: createdResponse,
    invalidates: [catalogTestKeys.all],
    silent: true,
  });
