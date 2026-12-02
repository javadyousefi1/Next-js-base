"use client";

import { useTableState } from "@repo/table/use-table-state";

import { DataTableToolbarHost } from "@/components/data-table/data-table-toolbar-host";

import { aiCallsSearchParams } from "../ai-calls.search-params";
import { useAiCallsFilters } from "./ai-calls-filters";

/** No text search on this API: only the Filters button (status, type, provider, reference). */
export function AiCallsToolbar() {
  const controls = useTableState(aiCallsSearchParams);
  const filters = useAiCallsFilters();

  return (
    <DataTableToolbarHost
      controls={controls}
      filters={filters}
      searchPlaceholder=""
      search={false}
    />
  );
}
