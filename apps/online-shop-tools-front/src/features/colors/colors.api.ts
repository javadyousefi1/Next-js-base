import { z } from "zod";

import { envelope } from "@/lib/backend-envelope";
import { useApiQuery } from "@/lib/query/api-hooks";

/**
 * The ONLY file that knows the backend's colors API: `GET /api/colors` — the garment colors a
 * catalog item is made with (a seeded table on the backend), in display order.
 */
export const COLORS_ENDPOINT = "/api/colors";

/** One garment color; `hex` is null for multicolor/patterned. */
export const colorSchema = z.object({
  key: z.string(),
  name: z.string(),
  hex: z.string().nullable(),
});
export type Color = z.infer<typeof colorSchema>;

const colorsResponse = envelope(z.array(colorSchema));

export const colorsKeys = {
  all: ["colors"] as const,
};

/** The list rarely changes: fetched once per session. */
export const useColorsQuery = () =>
  useApiQuery({
    key: colorsKeys.all,
    url: COLORS_ENDPOINT,
    schema: colorsResponse,
    staleTime: Infinity,
  });
