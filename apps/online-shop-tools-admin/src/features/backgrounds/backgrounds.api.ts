import { z } from "zod";

import { paginatedResponse, toBackendPage } from "@/lib/backend-envelope";
import { bffClient } from "@/lib/http/client";
import { imageSrc } from "@/lib/image-src";
import { useApiMutation, useApiQuery } from "@/lib/query/api-hooks";

import {
  backgroundNameSchema,
  type CreateBackgroundInput,
  type Background,
  type BackgroundsListParams,
} from "./schemas/background.schema";

/** The ONLY file that knows the backend's backgrounds API (`GET/POST /api/backgrounds`). */
export const BACKGROUNDS_ENDPOINT = "/api/backgrounds";

export function toBackendListQuery(params: BackgroundsListParams) {
  return { ...toBackendPage(params), name: params.name ?? undefined };
}

const backendBackgroundSchema = z
  .object({
    id: z.string(),
    name: backgroundNameSchema,
    imageUrl: z.string(),
    createdAt: z.string(),
  })
  .transform((background): Background => ({
    ...background,
    imageUrl: imageSrc(new URL(background.imageUrl).pathname),
  }));

export const backgroundsListResponse = paginatedResponse(backendBackgroundSchema);

export const backgroundsKeys = {
  all: ["backgrounds"] as const,
  list: (params: BackgroundsListParams) => ["backgrounds", "list", params] as const,
};

export const useBackgroundsListQuery = (params: BackgroundsListParams) =>
  useApiQuery({
    key: backgroundsKeys.list(params),
    url: BACKGROUNDS_ENDPOINT,
    params: toBackendListQuery(params),
    schema: backgroundsListResponse,
    keepPrevious: true,
    staleTime: 30_000,
  });

function toUploadForm({ name, image }: CreateBackgroundInput): FormData {
  const form = new FormData();
  form.append("endpoint", BACKGROUNDS_ENDPOINT);
  form.append("name", name);
  form.append("image", image, image.name);
  return form;
}

export const useCreateBackgroundMutation = () =>
  useApiMutation({
    client: bffClient,
    method: "POST",
    url: "/api/upload",
    body: toUploadForm,
    schema: z.unknown(),
    invalidates: [backgroundsKeys.all],
    silent: true,
  });
