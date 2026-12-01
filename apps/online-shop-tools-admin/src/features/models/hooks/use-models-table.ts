"use client";

import { tableSearchParams } from "@repo/table/search-params";
import { toTableController } from "@repo/table/to-table-controller";
import { useTableState } from "@repo/table/use-table-state";

import { useModelsListQuery } from "../models.api";

export function useModelsTable() {
  const { params, ...controls } = useTableState(tableSearchParams);
  return toTableController(controls, useModelsListQuery(params));
}
