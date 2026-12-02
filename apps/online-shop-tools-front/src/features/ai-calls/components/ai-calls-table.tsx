"use client";

import { DataTableView } from "@/components/data-table/data-table-view";

import { useAiCallsTable } from "../hooks/use-ai-calls-table";
import { useAiCallsColumns } from "./ai-calls-columns";
import { useAiCallsFilters } from "./ai-calls-filters";

export function AiCallsTable() {
  return (
    <DataTableView
      table={useAiCallsTable()}
      columns={useAiCallsColumns()}
      filters={useAiCallsFilters()}
      searchPlaceholder=""
    />
  );
}
