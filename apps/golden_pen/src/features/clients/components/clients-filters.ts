"use client";

import type { DataTableFilter } from "@repo/table/types";
import { useTranslations } from "next-intl";

import { CLIENT_PERIODS, CLIENT_TYPES, CLIENT_VIEWS } from "../schemas/client.schema";

/** Fields of the Filters drawer. Each `id` is a key of `clientsSearchParams`. */
export function useClientsFilters(): DataTableFilter[] {
  const t = useTranslations("Clients");

  return [
    {
      type: "select",
      id: "type",
      title: t("typeFilter"),
      options: CLIENT_TYPES.map((value) => ({ value, label: t(`types.${value}`) })),
    },
    {
      type: "select",
      id: "period",
      title: t("periodFilter"),
      options: CLIENT_PERIODS.map((value) => ({ value, label: t(`periods.${value}`) })),
    },
    {
      type: "select",
      id: "view",
      title: t("viewFilter"),
      options: CLIENT_VIEWS.map((value) => ({ value, label: t(`views.${value}`) })),
    },
  ];
}
