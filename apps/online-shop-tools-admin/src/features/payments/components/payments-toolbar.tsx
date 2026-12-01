"use client";

import { useTableState } from "@repo/table/use-table-state";

import { DataTableToolbarHost } from "@/components/data-table/data-table-toolbar-host";

import { paymentsSearchParams } from "../payments.search-params";
import { usePaymentsFilters } from "./payments-filters";

/** No text search on this API: only the Filters button (`userId`). */
export function PaymentsToolbar() {
  const controls = useTableState(paymentsSearchParams);
  const filters = usePaymentsFilters();

  return (
    <DataTableToolbarHost
      controls={controls}
      filters={filters}
      searchPlaceholder=""
      search={false}
    />
  );
}
