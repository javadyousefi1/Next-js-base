"use client";

import { useTableState } from "@repo/table/use-table-state";
import { Building2Icon, CalendarIcon, UserIcon, UsersIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useClientsSummaryQuery } from "../clients.api";
import { clientsSearchParams } from "../clients.search-params";

const numberFormat = new Intl.NumberFormat("fa-IR");

const format = (value: number | undefined) =>
  value === undefined ? undefined : numberFormat.format(value);

/**
 * The four summary cards (`value` is `undefined` while loading). They count the table's search and
 * view, but neither its type nor its period: the cards ARE those filters. «کل موکلین» clears both,
 * «جدید این ماه» sets the period to 30 days, the type cards set (or, pressed again, clear) the type.
 * `selected` is the one card that matches the table now.
 */
export function useClientsSummary() {
  const t = useTranslations("Clients.summary");
  const { params, setFilter } = useTableState(clientsSearchParams);
  const query = useClientsSummaryQuery({ q: params.q, period: null, view: params.view });
  const summary = query.data;

  const choose = (type: "1" | "2" | null, period: "30" | null) => {
    setFilter("type", type);
    setFilter("period", period);
  };
  const toggleType = (type: "1" | "2") => choose(params.type === type ? null : type, null);

  return {
    isError: query.isError,
    retry: () => void query.refetch(),
    cards: [
      {
        id: "total",
        icon: UsersIcon,
        label: t("total"),
        hint: t("totalHint"),
        value: format(summary?.total),
        selected: params.type === null && params.period === null,
        onSelect: () => choose(null, null),
      },
      {
        id: "new30Days",
        icon: CalendarIcon,
        label: t("new30Days"),
        hint: t("new30DaysHint"),
        value: format(summary?.new30Days),
        selected: params.type === null && params.period === "30",
        onSelect: () => choose(null, params.period === "30" ? null : "30"),
      },
      {
        id: "individual",
        icon: UserIcon,
        label: t("individual"),
        hint: t("individualHint"),
        value: format(summary?.individual),
        selected: params.type === "1",
        onSelect: () => toggleType("1"),
      },
      {
        id: "legalEntity",
        icon: Building2Icon,
        label: t("legalEntity"),
        hint: t("legalEntityHint"),
        value: format(summary?.legalEntity),
        selected: params.type === "2",
        onSelect: () => toggleType("2"),
      },
    ],
  };
}
