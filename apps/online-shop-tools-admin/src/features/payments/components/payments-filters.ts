"use client";

import type { DataTableFilter } from "@repo/table/types";
import { useTranslations } from "next-intl";

export function usePaymentsFilters(): DataTableFilter[] {
  const t = useTranslations("Payments");

  return [{ type: "text", id: "userId", title: t("userIdFilter"), placeholder: "UUID" }];
}
