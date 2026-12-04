import { z } from "zod";

import { paginatedResponse, toBackendPage } from "@/lib/backend-envelope";
import { imageSrc } from "@/lib/image-src";
import { useApiQuery } from "@/lib/query/api-hooks";

import {
  generationStrategySchema,
  jobStatusSchema,
  type GenerationsListParams,
} from "./schemas/generation.schema";

/** The ONLY file that knows the backend's admin generations oversight API. */
export const ADMIN_GENERATIONS_ENDPOINT = "/admin/generations";

/**
 * A generation with everything it used — result, catalog sheet/panels, model, pose, background,
 * prompt — as one zip, through `/api/proxy-image` (binary, with the token).
 */
export const generationArchiveHref = (id: string) =>
  imageSrc(`${ADMIN_GENERATIONS_ENDPOINT}/${id}/download`);

export function toBackendListQuery(params: GenerationsListParams) {
  return {
    ...toBackendPage(params),
    status: params.status ?? undefined,
    ownerId: params.ownerId || undefined,
  };
}

const backendGenerationSchema = z.object({
  id: z.string(),
  ownerId: z.string(),
  ownerPhone: z.string().nullable(),
  catalogId: z.string(),
  modelId: z.string(),
  poseId: z.string(),
  backgroundId: z.string(),
  strategy: generationStrategySchema,
  status: jobStatusSchema,
  resultUrl: z.string().nullable(),
  failureReason: z.string().nullable(),
  creditsCharged: z.number().int(),
  createdAt: z.string(),
});

export const generationsListResponse = paginatedResponse(backendGenerationSchema);

export const generationsKeys = {
  list: (params: GenerationsListParams) => ["generations", "list", params] as const,
};

export const useGenerationsListQuery = (params: GenerationsListParams) =>
  useApiQuery({
    key: generationsKeys.list(params),
    url: ADMIN_GENERATIONS_ENDPOINT,
    params: toBackendListQuery(params),
    schema: generationsListResponse,
    keepPrevious: true,
    staleTime: 15_000,
  });
