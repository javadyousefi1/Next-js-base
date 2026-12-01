"use client";

import type { DataTableColumn } from "@repo/table/types";
import { useTranslations } from "next-intl";
import Image from "next/image";

import { formatJalaliDate } from "@/lib/format-date";

import type { Background } from "../schemas/background.schema";

export function useBackgroundsColumns(): DataTableColumn<Background>[] {
  const t = useTranslations("Backgrounds");

  return [
    {
      id: "image",
      header: t("columns.image"),
      cell: (background) => (
        <Image
          src={background.imageUrl}
          alt=""
          width={48}
          height={48}
          unoptimized
          className="size-12 rounded object-cover"
        />
      ),
    },
    { id: "name", header: t("columns.name"), cell: (background) => background.name },
    {
      id: "createdAt",
      header: t("columns.createdAt"),
      cell: (background) => formatJalaliDate(background.createdAt),
    },
  ];
}
