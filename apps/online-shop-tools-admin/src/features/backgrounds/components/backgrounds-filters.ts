"use client";

import type { DataTableFilter } from "@repo/table/types";
import { useTranslations } from "next-intl";

import { BACKGROUND_NAMES } from "../schemas/background.schema";

export function useBackgroundsFilters(): DataTableFilter[] {
  const t = useTranslations("Backgrounds");

  return [
    {
      type: "select",
      id: "name",
      title: t("nameFilter"),
      options: BACKGROUND_NAMES.map((name) => ({ value: name, label: name })),
    },
  ];
}
