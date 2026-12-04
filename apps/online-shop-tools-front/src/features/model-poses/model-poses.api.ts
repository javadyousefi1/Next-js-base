import { z } from "zod";

import { paginatedResponse } from "@/lib/backend-envelope";
import { bffClient } from "@/lib/http/client";
import { imageSrc } from "@/lib/image-src";
import { useApiMutation, useApiQuery } from "@/lib/query/api-hooks";

import type { ModelPose, ModelPoseUploadInput } from "./schemas/model-pose.schema";

/**
 * The ONLY file that knows the backend's base-photo API: `GET/POST /admin/model-poses` (a POST
 * for a model and pose that already have one replaces its photo) and `DELETE /admin/model-poses/:id`.
 */
export const MODEL_POSES_ENDPOINT = "/admin/model-poses";

/** One model's base photos are few; the page lists the newest this many. */
const PAGE = { page: 1, limit: 100 } as const;

export type ModelPosesListParams = { modelId: string | null; poseId: string | null };

const backendModelPoseSchema = z
  .object({
    id: z.string(),
    modelId: z.string(),
    modelName: z.string().nullable(),
    poseId: z.string(),
    poseName: z.string().nullable(),
    imageUrl: z.string(),
    updatedAt: z.string(),
  })
  .transform((row): ModelPose => ({
    ...row,
    // The same URL after a replacement: `?v=` makes the browser load the new photo.
    imageUrl: `${imageSrc(new URL(row.imageUrl).pathname)}?v=${Date.parse(row.updatedAt)}`,
  }));

export const modelPosesListResponse = paginatedResponse(backendModelPoseSchema);

export const modelPosesKeys = {
  all: ["modelPoses"] as const,
  list: (params: ModelPosesListParams) => ["modelPoses", "list", params] as const,
};

export const useModelPosesListQuery = (params: ModelPosesListParams, enabled = true) =>
  useApiQuery({
    key: modelPosesKeys.list(params),
    url: MODEL_POSES_ENDPOINT,
    params: {
      ...PAGE,
      modelId: params.modelId ?? undefined,
      poseId: params.poseId ?? undefined,
    },
    schema: modelPosesListResponse,
    enabled,
    keepPrevious: true,
  });

function toUploadForm({ modelId, poseId, image }: ModelPoseUploadInput): FormData {
  const form = new FormData();
  form.append("endpoint", MODEL_POSES_ENDPOINT);
  form.append("modelId", modelId);
  form.append("poseId", poseId);
  form.append("image", image, image.name);
  return form;
}

/** Creates the pair's base photo, or replaces it. */
export const useUploadModelPoseMutation = () =>
  useApiMutation({
    client: bffClient,
    method: "POST",
    url: "/api/upload",
    body: toUploadForm,
    schema: z.unknown(),
    invalidates: [modelPosesKeys.all],
    silent: true,
  });

export const useDeleteModelPoseMutation = () =>
  useApiMutation({
    method: "DELETE",
    url: (id: string) => `${MODEL_POSES_ENDPOINT}/${id}`,
    schema: z.unknown(),
    invalidates: [modelPosesKeys.all],
  });
