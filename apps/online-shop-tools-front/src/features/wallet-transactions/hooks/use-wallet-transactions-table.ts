"use client";

import { toTableController } from "@repo/table/to-table-controller";
import { useTableState } from "@repo/table/use-table-state";

import { useWalletTransactionsListQuery } from "../wallet-transactions.api";
import { walletTransactionsSearchParams } from "../wallet-transactions.search-params";

export function useWalletTransactionsTable() {
  const { params, ...controls } = useTableState(walletTransactionsSearchParams);
  return toTableController(controls, useWalletTransactionsListQuery(params));
}
