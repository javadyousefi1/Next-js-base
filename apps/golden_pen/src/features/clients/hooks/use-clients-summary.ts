"use client";

import { useTableState } from "@repo/table/use-table-state";
import { useTranslations } from "next-intl";

import { useClientsSummaryQuery } from "../clients.api";
import { clientsSearchParams } from "../clients.search-params";

const numberFormat = new Intl.NumberFormat("fa-IR");

const format = (value: number | undefined) =>
  value === undefined ? undefined : numberFormat.format(value);

/**
 * The four summary cards (`value` is `undefined` while loading). They follow the table's search,
 * period and removed view, but not its type; the two type cards toggle the type filter.
 */
export function useClientsSummary() {
  const t = useTranslations("Clients.summary");
  const { params, setFilter } = useTableState(clientsSearchParams);
  const query = useClientsSummaryQuery({ q: params.q, period: params.period, view: params.view });
  const summary = query.data;
  const toggleType = (type: "1" | "2") => setFilter("type", params.type === type ? null : type);

  return {
    isError: query.isError,
    retry: () => void query.refetch(),
    cards: [
      { id: "total", label: t("total"), hint: t("totalHint"), value: format(summary?.total) },
      {
        id: "new30Days",
        label: t("new30Days"),
        hint: t("new30DaysHint"),
        value: format(summary?.new30Days),
      },
      {
        id: "individual",
        label: t("individual"),
        hint: t("filterHint"),
        value: format(summary?.individual),
        selected: params.type === "1",
        onToggle: () => toggleType("1"),
      },
      {
        id: "legalEntity",
        label: t("legalEntity"),
        hint: t("filterHint"),
        value: format(summary?.legalEntity),
        selected: params.type === "2",
        onToggle: () => toggleType("2"),
      },
    ],
  };
}
