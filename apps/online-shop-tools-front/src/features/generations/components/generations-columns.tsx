"use client";

import type { DataTableColumn } from "@repo/table/types";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { DownloadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";

import { formatJalaliDate } from "@/lib/format-date";

import { generationArchiveHref } from "../generations.api";
import type { Generation } from "../schemas/generation.schema";

const STATUS_VARIANT = {
  completed: "default",
  queued: "secondary",
  retrying: "secondary",
  failed: "destructive",
} as const;

export function useGenerationsColumns(): DataTableColumn<Generation>[] {
  const t = useTranslations("Generations");

  return [
    {
      id: "result",
      header: t("columns.result"),
      cell: (row) =>
        row.resultUrl ? (
          <Image
            src={row.resultUrl}
            alt=""
            width={48}
            height={48}
            unoptimized
            className="size-12 rounded object-cover"
          />
        ) : (
          "—"
        ),
    },
    {
      id: "ownerPhone",
      header: t("columns.owner"),
      cell: (row) => (
        <span dir="ltr" className="tabular-nums">
          {row.ownerPhone ?? row.ownerId}
        </span>
      ),
    },
    {
      id: "status",
      header: t("columns.status"),
      cell: (row) => (
        <Badge variant={STATUS_VARIANT[row.status]}>{t(`statuses.${row.status}`)}</Badge>
      ),
    },
    {
      id: "strategy",
      header: t("columns.strategy"),
      cell: (row) => <Badge variant="outline">{t(`strategies.${row.strategy}`)}</Badge>,
    },
    {
      id: "creditsCharged",
      header: t("columns.creditsCharged"),
      cell: (row) => <span dir="ltr">{row.creditsCharged.toLocaleString("fa-IR")}</span>,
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
    {
      id: "actions",
      header: "",
      cell: (row) => (
        <Button
          variant="ghost"
          size="icon-sm"
          render={<a href={generationArchiveHref(row.id)} download aria-label={t("download")} />}
        >
          <DownloadIcon />
        </Button>
      ),
    },
  ];
}
