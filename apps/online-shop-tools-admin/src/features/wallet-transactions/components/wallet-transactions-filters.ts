"use client";

import type { DataTableFilter } from "@repo/table/types";
import { useTranslations } from "next-intl";

export function useWalletTransactionsFilters(): DataTableFilter[] {
  const t = useTranslations("WalletTransactions");

  return [{ type: "text", id: "userId", title: t("userIdFilter"), placeholder: "UUID" }];
}
