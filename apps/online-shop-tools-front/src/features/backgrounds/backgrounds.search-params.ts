import { filterParams, tableSearchParams } from "@repo/table/search-params";
import { createLoader } from "nuqs/server";

import { BACKGROUND_NAMES } from "./schemas/background.schema";

/** URL state of the backgrounds table. No text search on this API: only the `name` filter. */
export const backgroundsSearchParams = {
  ...tableSearchParams,
  name: filterParams.select(BACKGROUND_NAMES),
};

export const loadBackgroundsSearchParams = createLoader(backgroundsSearchParams);
