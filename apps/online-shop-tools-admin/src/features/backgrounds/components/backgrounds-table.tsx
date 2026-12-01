"use client";

import { DataTableView } from "@/components/data-table/data-table-view";

import { useBackgroundsTable } from "../hooks/use-backgrounds-table";
import { useBackgroundsColumns } from "./backgrounds-columns";
import { useBackgroundsFilters } from "./backgrounds-filters";

export function BackgroundsTable() {
  return (
    <DataTableView
      table={useBackgroundsTable()}
      columns={useBackgroundsColumns()}
      filters={useBackgroundsFilters()}
      searchPlaceholder=""
    />
  );
}
