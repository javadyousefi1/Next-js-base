"use client";

import { toTableController } from "@repo/table/to-table-controller";
import { useTableState } from "@repo/table/use-table-state";

import { usePaymentsListQuery } from "../payments.api";
import { paymentsSearchParams } from "../payments.search-params";

export function usePaymentsTable() {
  const { params, ...controls } = useTableState(paymentsSearchParams);
  return toTableController(controls, usePaymentsListQuery(params));
}
