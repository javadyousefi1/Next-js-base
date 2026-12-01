import { filterParams, tableSearchParams } from "@repo/table/search-params";
import { createLoader } from "nuqs/server";

import { POSE_NAMES } from "./schemas/pose.schema";

/** URL state of the poses table. No text search on this API: only the `name` filter. */
export const posesSearchParams = {
  ...tableSearchParams,
  name: filterParams.select(POSE_NAMES),
};

export const loadPosesSearchParams = createLoader(posesSearchParams);
