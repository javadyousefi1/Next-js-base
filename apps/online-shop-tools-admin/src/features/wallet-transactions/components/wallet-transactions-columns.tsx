"use client";

import type { DataTableColumn } from "@repo/table/types";
import { Badge } from "@repo/ui/components/badge";
import { cn } from "@repo/ui/lib/utils";
import { useTranslations } from "next-intl";

import { formatJalaliDate } from "@/lib/format-date";

import type { WalletTransaction } from "../schemas/wallet-transaction.schema";

export function useWalletTransactionsColumns(): DataTableColumn<WalletTransaction>[] {
  const t = useTranslations("WalletTransactions");

  return [
    {
      id: "userId",
      header: t("columns.userId"),
      cell: (row) => (
        <span dir="ltr" className="font-mono text-xs">
          {row.userId}
        </span>
      ),
    },
    {
      id: "type",
      header: t("columns.type"),
      cell: (row) => <Badge variant="secondary">{t(`types.${row.type}`)}</Badge>,
    },
    {
      id: "amount",
      header: t("columns.amount"),
      cell: (row) => (
        <span dir="ltr" className={cn(row.amount > 0 ? "text-success" : "text-destructive")}>
          {row.amount > 0 ? "+" : ""}
          {row.amount.toLocaleString("fa-IR")}
        </span>
      ),
    },
    {
      id: "balanceAfter",
      header: t("columns.balanceAfter"),
      cell: (row) => <span dir="ltr">{row.balanceAfter.toLocaleString("fa-IR")}</span>,
    },
    {
      id: "note",
      header: t("columns.note"),
      cell: (row) => row.note ?? "—",
    },
    {
      id: "createdAt",
      header: t("columns.createdAt"),
      cell: (row) => formatJalaliDate(row.createdAt),
    },
  ];
}
