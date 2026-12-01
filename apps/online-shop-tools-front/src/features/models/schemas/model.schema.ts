import { PAGE_SIZES } from "@repo/table/search-params";
import { z } from "zod";

export const MODEL_GENDERS = ["male", "female"] as const;
export const modelGenderSchema = z.enum(MODEL_GENDERS);
export type ModelGender = (typeof MODEL_GENDERS)[number];

export type Model = {
  id: string;
  name: string;
  gender: ModelGender | null;
  hasHijab: boolean | null;
  createdAt: string;
  images: { front: string; left: string; right: string };
};

export const modelsListParamsSchema = z.object({
  page: z.number().int().min(1).catch(1),
  pageSize: z.number().int().min(1).max(100).catch(PAGE_SIZES[0]),
});
export type ModelsListParams = z.output<typeof modelsListParamsSchema>;

export const createModelSchema = z.object({
  name: z.string().trim().min(1, { error: "nameRequired" }).max(100),
  gender: modelGenderSchema,
  hasHijab: z.boolean(),
  front: z.instanceof(File, { error: "imageRequired" }).refine((file) => file.size > 0),
  left: z.instanceof(File, { error: "imageRequired" }).refine((file) => file.size > 0),
  right: z.instanceof(File, { error: "imageRequired" }).refine((file) => file.size > 0),
});
export type CreateModelInput = z.infer<typeof createModelSchema>;
