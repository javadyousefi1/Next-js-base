import { PAGE_SIZES } from "@repo/table/search-params";
import { z } from "zod";

export const POSE_NAMES = ["Full body", "Mid body", "Upper body", "Lower body"] as const;
export const poseNameSchema = z.enum(POSE_NAMES);
export type PoseName = (typeof POSE_NAMES)[number];

export type Pose = {
  id: string;
  name: PoseName;
  imageUrl: string;
  createdAt: string;
};

export const posesListParamsSchema = z.object({
  page: z.number().int().min(1).catch(1),
  pageSize: z.number().int().min(1).max(100).catch(PAGE_SIZES[0]),
  name: poseNameSchema.nullable().catch(null),
});
export type PosesListParams = z.output<typeof posesListParamsSchema>;

export const createPoseSchema = z.object({
  name: poseNameSchema,
  image: z
    .instanceof(File, { error: "imageRequired" })
    .refine((file) => file.size > 0, { error: "imageRequired" }),
});
export type CreatePoseInput = z.infer<typeof createPoseSchema>;
