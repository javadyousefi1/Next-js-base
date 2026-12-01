"use client";

import { toTableController } from "@repo/table/to-table-controller";
import { useTableState } from "@repo/table/use-table-state";

import { usePosesListQuery } from "../poses.api";
import { posesSearchParams } from "../poses.search-params";

export function usePosesTable() {
  const { params, ...controls } = useTableState(posesSearchParams);
  return toTableController(controls, usePosesListQuery(params));
}
