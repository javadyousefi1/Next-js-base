import { z } from "zod";

import { paginatedResponse, toBackendPage } from "@/lib/backend-envelope";
import { bffClient } from "@/lib/http/client";
import { imageSrc } from "@/lib/image-src";
import { useApiMutation, useApiQuery } from "@/lib/query/api-hooks";

import {
  modelGenderSchema,
  type CreateModelInput,
  type Model,
  type ModelsListParams,
} from "./schemas/model.schema";

/**
 * The ONLY file that knows the backend's models API (`GET/POST /api/models`). As an admin,
 * `GET` already answers with every shared model (`creatorId: null`) — admin-created models are
 * always shared, so there is no separate admin-wide endpoint to call.
 */
export const MODELS_ENDPOINT = "/api/models";

const backendModelSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    gender: modelGenderSchema.nullable(),
    hasHijab: z.boolean().nullable(),
    createdAt: z.string(),
    images: z.object({ front: z.string(), left: z.string(), right: z.string() }),
  })
  .transform((model): Model => ({
    ...model,
    images: {
      front: imageSrc(new URL(model.images.front).pathname),
      left: imageSrc(new URL(model.images.left).pathname),
      right: imageSrc(new URL(model.images.right).pathname),
    },
  }));

export const modelsListResponse = paginatedResponse(backendModelSchema);

export const modelsKeys = {
  all: ["models"] as const,
  list: (params: ModelsListParams) => ["models", "list", params] as const,
};

export const useModelsListQuery = (params: ModelsListParams) =>
  useApiQuery({
    key: modelsKeys.list(params),
    url: MODELS_ENDPOINT,
    params: toBackendPage(params),
    schema: modelsListResponse,
    keepPrevious: true,
    staleTime: 30_000,
  });

function toUploadForm({ name, gender, hasHijab, front, left, right }: CreateModelInput): FormData {
  const form = new FormData();
  form.append("endpoint", MODELS_ENDPOINT);
  form.append("name", name);
  form.append("gender", gender);
  form.append("hasHijab", String(hasHijab));
  form.append("front", front, front.name);
  form.append("left", left, left.name);
  form.append("right", right, right.name);
  return form;
}

export const useCreateModelMutation = () =>
  useApiMutation({
    client: bffClient,
    method: "POST",
    url: "/api/upload",
    body: toUploadForm,
    schema: z.unknown(),
    invalidates: [modelsKeys.all],
    silent: true,
  });
