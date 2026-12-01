"use client";

import { toTableController } from "@repo/table/to-table-controller";
import { useTableState } from "@repo/table/use-table-state";

import { useBackgroundsListQuery } from "../backgrounds.api";
import { backgroundsSearchParams } from "../backgrounds.search-params";

export function useBackgroundsTable() {
  const { params, ...controls } = useTableState(backgroundsSearchParams);
  return toTableController(controls, useBackgroundsListQuery(params));
}
