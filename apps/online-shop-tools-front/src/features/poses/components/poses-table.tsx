"use client";

import { DataTableView } from "@/components/data-table/data-table-view";

import { usePosesTable } from "../hooks/use-poses-table";
import { usePosesColumns } from "./poses-columns";
import { usePosesFilters } from "./poses-filters";

export function PosesTable() {
  return (
    <DataTableView
      table={usePosesTable()}
      columns={usePosesColumns()}
      filters={usePosesFilters()}
      searchPlaceholder=""
    />
  );
}
