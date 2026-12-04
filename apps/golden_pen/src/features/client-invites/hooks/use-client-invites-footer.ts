"use client";

import { useDataTable } from "@repo/table/data-table-context";
import { useTranslations } from "next-intl";

import { useInviteSummaryQuery } from "../client-invites.api";

/** The line under the table («۴ لینک · ۲ فعال», from the summary) and whether the list needs page buttons too. */
export function useClientInvitesFooter() {
  const t = useTranslations("ClientInvites");
  const { table } = useDataTable();
  const summary = useInviteSummaryQuery().data;
  const pageCount = Math.ceil(table.total / table.state.pageSize);

  return {
    isLoading: table.isLoading,
    text: summary ? t("footer", { total: summary.total, active: summary.active }) : "",
    hasPages: pageCount > 1,
  };
}
