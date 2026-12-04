"use client";

import { toTableController } from "@repo/table/to-table-controller";
import { useTableState } from "@repo/table/use-table-state";

import { useClientsListQuery } from "../clients.api";
import { clientsSearchParams } from "../clients.search-params";

/** URL state → clients query → everything the data-table components need. */
export function useClientsTable() {
  const { params, ...controls } = useTableState(clientsSearchParams);
  return toTableController(controls, useClientsListQuery(params));
}
