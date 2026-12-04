import { z } from "zod";

/** A model's base photo in one pose (the `base-edit` generation strategy draws over it). */
export type ModelPose = {
  id: string;
  modelId: string;
  modelName: string | null;
  poseId: string;
  poseName: string | null;
  /** `/api/proxy-image/...`: private, through the BFF. */
  imageUrl: string;
  updatedAt: string;
};

/** The upload form: a model, a pose and the photo (portrait — the backend checks it too). */
export const modelPoseUploadSchema = z.object({
  modelId: z.string({ error: "modelRequired" }),
  poseId: z.string({ error: "poseRequired" }),
  image: z.instanceof(File, { error: "imageRequired" }),
});
export type ModelPoseUploadInput = z.infer<typeof modelPoseUploadSchema>;
