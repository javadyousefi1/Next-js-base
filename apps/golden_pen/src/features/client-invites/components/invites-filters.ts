"use client";

import type { DataTableFilter } from "@repo/table/types";
import { useTranslations } from "next-intl";

import { INVITE_DELETED_FILTERS } from "../schemas/invite.schema";

/** Fields of the Filters drawer. Each `id` is a key of `clientInvitesSearchParams`. */
export function useInvitesFilters(): DataTableFilter[] {
  const t = useTranslations("ClientInvites");

  return [
    {
      type: "select",
      id: "deleted",
      title: t("deletedFilter"),
      options: INVITE_DELETED_FILTERS.map((value) => ({ value, label: t(`deleted.${value}`) })),
    },
  ];
}
