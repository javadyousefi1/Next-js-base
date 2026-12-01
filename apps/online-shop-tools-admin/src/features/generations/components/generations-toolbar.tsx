"use client";

import { useTableState } from "@repo/table/use-table-state";

import { DataTableToolbarHost } from "@/components/data-table/data-table-toolbar-host";

import { generationsSearchParams } from "../generations.search-params";
import { useGenerationsFilters } from "./generations-filters";

/** No text search on this API: only the Filters button (`status`, `ownerId`). */
export function GenerationsToolbar() {
  const controls = useTableState(generationsSearchParams);
  const filters = useGenerationsFilters();

  return (
    <DataTableToolbarHost
      controls={controls}
      filters={filters}
      searchPlaceholder=""
      search={false}
    />
  );
}
