"use client";

import { DataTableView } from "@/components/data-table/data-table-view";

import { usePaymentsTable } from "../hooks/use-payments-table";
import { usePaymentsColumns } from "./payments-columns";
import { usePaymentsFilters } from "./payments-filters";

export function PaymentsTable() {
  return (
    <DataTableView
      table={usePaymentsTable()}
      columns={usePaymentsColumns()}
      filters={usePaymentsFilters()}
      searchPlaceholder=""
    />
  );
}
