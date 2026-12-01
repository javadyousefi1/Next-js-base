"use client";

import type { DataTableFilter } from "@repo/table/types";
import { useTranslations } from "next-intl";

import { POSE_NAMES } from "../schemas/pose.schema";

export function usePosesFilters(): DataTableFilter[] {
  const t = useTranslations("Poses");

  return [
    {
      type: "select",
      id: "name",
      title: t("nameFilter"),
      options: POSE_NAMES.map((name) => ({ value: name, label: name })),
    },
  ];
}
