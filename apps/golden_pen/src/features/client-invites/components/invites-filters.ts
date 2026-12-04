"use client";

import type { DataTableFilter } from "@repo/table/types";
import { useTranslations } from "next-intl";

import { INVITE_DELETED_FILTERS, INVITE_STATUS_FILTERS } from "../schemas/invite.schema";

/** Fields of the Filters drawer. Each `id` is a key of `clientInvitesSearchParams`. */
export function useInvitesFilters(): DataTableFilter[] {
  const t = useTranslations("ClientInvites");

  return [
    {
      type: "select",
      id: "status",
      title: t("statusFilter"),
      options: INVITE_STATUS_FILTERS.map((value) => ({
        value,
        label: t(`statusFilters.${value}`),
      })),
    },
    {
      type: "select",
      id: "deleted",
      title: t("deletedFilter"),
      options: INVITE_DELETED_FILTERS.map((value) => ({ value, label: t(`deleted.${value}`) })),
    },
  ];
}
