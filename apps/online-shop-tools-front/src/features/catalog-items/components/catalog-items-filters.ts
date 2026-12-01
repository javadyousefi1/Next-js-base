"use client";

import type { DataTableFilter } from "@repo/table/types";
import { useTranslations } from "next-intl";

import { JOB_STATUSES } from "../schemas/catalog-item.schema";

export function useCatalogItemsFilters(): DataTableFilter[] {
  const t = useTranslations("CatalogItems");

  return [
    {
      type: "select",
      id: "status",
      title: t("statusFilter"),
      options: JOB_STATUSES.map((status) => ({ value: status, label: t(`statuses.${status}`) })),
    },
    { type: "text", id: "ownerId", title: t("ownerIdFilter"), placeholder: "UUID" },
  ];
}
