"use client";

import { DataTableView } from "@/components/data-table/data-table-view";

import { useWalletTransactionsTable } from "../hooks/use-wallet-transactions-table";
import { useWalletTransactionsColumns } from "./wallet-transactions-columns";
import { useWalletTransactionsFilters } from "./wallet-transactions-filters";

export function WalletTransactionsTable() {
  return (
    <DataTableView
      table={useWalletTransactionsTable()}
      columns={useWalletTransactionsColumns()}
      filters={useWalletTransactionsFilters()}
      searchPlaceholder=""
    />
  );
}
