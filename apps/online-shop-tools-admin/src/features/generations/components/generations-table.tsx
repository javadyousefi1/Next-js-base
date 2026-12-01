"use client";

import { DataTableView } from "@/components/data-table/data-table-view";

import { useGenerationsTable } from "../hooks/use-generations-table";
import { useGenerationsColumns } from "./generations-columns";
import { useGenerationsFilters } from "./generations-filters";

export function GenerationsTable() {
  return (
    <DataTableView
      table={useGenerationsTable()}
      columns={useGenerationsColumns()}
      filters={useGenerationsFilters()}
      searchPlaceholder=""
    />
  );
}
