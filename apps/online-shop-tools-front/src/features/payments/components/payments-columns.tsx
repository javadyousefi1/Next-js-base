"use client";

import type { DataTableColumn } from "@repo/table/types";
import { Badge } from "@repo/ui/components/badge";
import { useTranslations } from "next-intl";

import { formatJalaliDate } from "@/lib/format-date";

import type { Payment } from "../schemas/payment.schema";

const STATUS_VARIANT = {
  paid: "default",
  initiated: "secondary",
  failed: "destructive",
  expired: "outline",
} as const;

export function usePaymentsColumns(): DataTableColumn<Payment>[] {
  const t = useTranslations("Payments");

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
      id: "credits",
      header: t("columns.credits"),
      cell: (row) => <span dir="ltr">{row.credits.toLocaleString("fa-IR")}</span>,
    },
    {
      id: "amountToman",
      header: t("columns.amountToman"),
      cell: (row) => <span dir="ltr">{row.amountToman.toLocaleString("fa-IR")}</span>,
    },
    {
      id: "status",
      header: t("columns.status"),
      cell: (row) => (
        <Badge variant={STATUS_VARIANT[row.status]}>{t(`statuses.${row.status}`)}</Badge>
      ),
    },
    {
      id: "refId",
      header: t("columns.refId"),
      cell: (row) => (row.refId ? <span dir="ltr">{row.refId}</span> : "—"),
    },
    {
      id: "failureReason",
      header: t("columns.failureReason"),
      cell: (row) => row.failureReason ?? "—",
    },
    {
      id: "createdAt",
      header: t("columns.createdAt"),
      cell: (row) => formatJalaliDate(row.createdAt),
    },
  ];
}
