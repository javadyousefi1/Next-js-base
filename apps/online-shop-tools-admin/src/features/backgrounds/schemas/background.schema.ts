import { PAGE_SIZES } from "@repo/table/search-params";
import { z } from "zod";

export const BACKGROUND_NAMES = ["Studio", "Indoor", "Outdoor"] as const;
export const backgroundNameSchema = z.enum(BACKGROUND_NAMES);
export type BackgroundName = (typeof BACKGROUND_NAMES)[number];

export type Background = {
  id: string;
  name: BackgroundName;
  imageUrl: string;
  createdAt: string;
};

export const backgroundsListParamsSchema = z.object({
  page: z.number().int().min(1).catch(1),
  pageSize: z.number().int().min(1).max(100).catch(PAGE_SIZES[0]),
  name: backgroundNameSchema.nullable().catch(null),
});
export type BackgroundsListParams = z.output<typeof backgroundsListParamsSchema>;

export const createBackgroundSchema = z.object({
  name: backgroundNameSchema,
  image: z
    .instanceof(File, { error: "imageRequired" })
    .refine((file) => file.size > 0, { error: "imageRequired" }),
});
export type CreateBackgroundInput = z.infer<typeof createBackgroundSchema>;
