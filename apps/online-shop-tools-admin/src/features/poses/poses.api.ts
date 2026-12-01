import { z } from "zod";

import { paginatedResponse, toBackendPage } from "@/lib/backend-envelope";
import { bffClient } from "@/lib/http/client";
import { imageSrc } from "@/lib/image-src";
import { useApiMutation, useApiQuery } from "@/lib/query/api-hooks";

import {
  poseNameSchema,
  type CreatePoseInput,
  type Pose,
  type PosesListParams,
} from "./schemas/pose.schema";

/** The ONLY file that knows the backend's poses API (`GET/POST /api/poses`). */
export const POSES_ENDPOINT = "/api/poses";

export function toBackendListQuery(params: PosesListParams) {
  return { ...toBackendPage(params), name: params.name ?? undefined };
}

const backendPoseSchema = z
  .object({ id: z.string(), name: poseNameSchema, imageUrl: z.string(), createdAt: z.string() })
  .transform((pose): Pose => ({ ...pose, imageUrl: imageSrc(new URL(pose.imageUrl).pathname) }));

export const posesListResponse = paginatedResponse(backendPoseSchema);

export const posesKeys = {
  all: ["poses"] as const,
  list: (params: PosesListParams) => ["poses", "list", params] as const,
};

export const usePosesListQuery = (params: PosesListParams) =>
  useApiQuery({
    key: posesKeys.list(params),
    url: POSES_ENDPOINT,
    params: toBackendListQuery(params),
    schema: posesListResponse,
    keepPrevious: true,
    staleTime: 30_000,
  });

function toUploadForm({ name, image }: CreatePoseInput): FormData {
  const form = new FormData();
  form.append("endpoint", POSES_ENDPOINT);
  form.append("name", name);
  form.append("image", image, image.name);
  return form;
}

export const useCreatePoseMutation = () =>
  useApiMutation({
    client: bffClient,
    method: "POST",
    url: "/api/upload",
    body: toUploadForm,
    schema: z.unknown(),
    invalidates: [posesKeys.all],
    silent: true,
  });
