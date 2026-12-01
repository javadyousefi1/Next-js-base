import { filterParams, tableSearchParams } from "@repo/table/search-params";
import { createLoader } from "nuqs/server";

import { JOB_STATUSES } from "./schemas/catalog-item.schema";

/** URL state of the catalog-items table. No text search: `status` and `ownerId` filters. */
export const catalogItemsSearchParams = {
  ...tableSearchParams,
  status: filterParams.select(JOB_STATUSES),
  ownerId: filterParams.text(),
};

export const loadCatalogItemsSearchParams = createLoader(catalogItemsSearchParams);
