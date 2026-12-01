"use client";

import { useTableState } from "@repo/table/use-table-state";

import { DataTableToolbarHost } from "@/components/data-table/data-table-toolbar-host";

import { walletTransactionsSearchParams } from "../wallet-transactions.search-params";
import { useWalletTransactionsFilters } from "./wallet-transactions-filters";

/** No text search on this API: only the Filters button (`userId`). */
export function WalletTransactionsToolbar() {
  const controls = useTableState(walletTransactionsSearchParams);
  const filters = useWalletTransactionsFilters();

  return (
    <DataTableToolbarHost
      controls={controls}
      filters={filters}
      searchPlaceholder=""
      search={false}
    />
  );
}
