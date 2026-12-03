"use client";

import type { DataTableColumn } from "@repo/table/types";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { DownloadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";

import { formatJalaliDate } from "@/lib/format-date";

import { catalogItemArchiveHref } from "../catalog-items.api";
import type { CatalogItem } from "../schemas/catalog-item.schema";

const STATUS_VARIANT = {
  completed: "default",
  queued: "secondary",
  retrying: "secondary",
  failed: "destructive",
} as const;

export function useCatalogItemsColumns(): DataTableColumn<CatalogItem>[] {
  const t = useTranslations("CatalogItems");
  const tGarment = useTranslations("Garment");

  return [
    {
      id: "result",
      header: t("columns.result"),
      cell: (row) =>
        row.resultUrl ? (
          <Image
            src={row.resultUrl}
            alt=""
            width={72}
            height={48}
            unoptimized
            className="h-12 w-18 rounded bg-white object-contain"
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
      id: "audience",
      header: t("columns.audience"),
      cell: (row) => t(`audiences.${row.audience}`),
    },
    {
      id: "garment",
      header: t("columns.garment"),
      cell: (row) =>
        row.garmentType
          ? [
              tGarment(`types.${row.garmentType}`),
              row.material && tGarment(`materials.${row.material}`),
            ]
              .filter(Boolean)
              .join(" · ")
          : "—",
    },
    {
      id: "status",
      header: t("columns.status"),
      cell: (row) => (
        <Badge variant={STATUS_VARIANT[row.status]}>{t(`statuses.${row.status}`)}</Badge>
      ),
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
          render={<a href={catalogItemArchiveHref(row.id)} download aria-label={t("download")} />}
        >
          <DownloadIcon />
        </Button>
      ),
    },
  ];
}
