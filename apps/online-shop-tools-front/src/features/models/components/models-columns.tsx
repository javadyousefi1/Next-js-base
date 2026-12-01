"use client";

import type { DataTableColumn } from "@repo/table/types";
import { Badge } from "@repo/ui/components/badge";
import { useTranslations } from "next-intl";
import Image from "next/image";

import { formatJalaliDate } from "@/lib/format-date";

import type { Model } from "../schemas/model.schema";

export function useModelsColumns(): DataTableColumn<Model>[] {
  const t = useTranslations("Models");

  return [
    {
      id: "image",
      header: t("columns.image"),
      cell: (model) => (
        <Image
          src={model.images.front}
          alt=""
          width={48}
          height={48}
          unoptimized
          className="size-12 rounded object-cover"
        />
      ),
    },
    { id: "name", header: t("columns.name"), cell: (model) => model.name },
    {
      id: "gender",
      header: t("columns.gender"),
      cell: (model) => (model.gender ? t(`genders.${model.gender}`) : "—"),
    },
    {
      id: "hasHijab",
      header: t("columns.hasHijab"),
      cell: (model) =>
        model.hasHijab === null ? (
          "—"
        ) : (
          <Badge variant="secondary">{model.hasHijab ? t("yes") : t("no")}</Badge>
        ),
    },
    {
      id: "createdAt",
      header: t("columns.createdAt"),
      cell: (model) => formatJalaliDate(model.createdAt),
    },
  ];
}
