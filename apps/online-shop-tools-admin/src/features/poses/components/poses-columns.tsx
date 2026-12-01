"use client";

import type { DataTableColumn } from "@repo/table/types";
import { useTranslations } from "next-intl";
import Image from "next/image";

import { formatJalaliDate } from "@/lib/format-date";

import type { Pose } from "../schemas/pose.schema";

export function usePosesColumns(): DataTableColumn<Pose>[] {
  const t = useTranslations("Poses");

  return [
    {
      id: "image",
      header: t("columns.image"),
      cell: (pose) => (
        <Image
          src={pose.imageUrl}
          alt=""
          width={48}
          height={48}
          unoptimized
          className="size-12 rounded object-cover"
        />
      ),
    },
    { id: "name", header: t("columns.name"), cell: (pose) => pose.name },
    {
      id: "createdAt",
      header: t("columns.createdAt"),
      cell: (pose) => formatJalaliDate(pose.createdAt),
    },
  ];
}
