"use client";

import { toTableController } from "@repo/table/to-table-controller";
import { useTableState } from "@repo/table/use-table-state";

import { useGenerationsListQuery } from "../generations.api";
import { generationsSearchParams } from "../generations.search-params";

export function useGenerationsTable() {
  const { params, ...controls } = useTableState(generationsSearchParams);
  return toTableController(controls, useGenerationsListQuery(params));
}
