"use client";

import { toTableController } from "@repo/table/to-table-controller";
import { useTableState } from "@repo/table/use-table-state";

import { useAiCallsListQuery } from "../ai-calls.api";
import { aiCallsSearchParams } from "../ai-calls.search-params";

export function useAiCallsTable() {
  const { params, ...controls } = useTableState(aiCallsSearchParams);
  return toTableController(controls, useAiCallsListQuery(params));
}
