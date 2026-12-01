"use client";

import { useTableState } from "@repo/table/use-table-state";

import { DataTableToolbarHost } from "@/components/data-table/data-table-toolbar-host";

import { catalogItemsSearchParams } from "../catalog-items.search-params";
import { useCatalogItemsFilters } from "./catalog-items-filters";

/** No text search on this API: only the Filters button (`status`, `ownerId`). */
export function CatalogItemsToolbar() {
  const controls = useTableState(catalogItemsSearchParams);
  const filters = useCatalogItemsFilters();

  return (
    <DataTableToolbarHost
      controls={controls}
      filters={filters}
      searchPlaceholder=""
      search={false}
    />
  );
}
