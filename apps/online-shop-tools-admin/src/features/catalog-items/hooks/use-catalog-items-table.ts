"use client";

import { toTableController } from "@repo/table/to-table-controller";
import { useTableState } from "@repo/table/use-table-state";

import { useCatalogItemsListQuery } from "../catalog-items.api";
import { catalogItemsSearchParams } from "../catalog-items.search-params";

export function useCatalogItemsTable() {
  const { params, ...controls } = useTableState(catalogItemsSearchParams);
  return toTableController(controls, useCatalogItemsListQuery(params));
}
