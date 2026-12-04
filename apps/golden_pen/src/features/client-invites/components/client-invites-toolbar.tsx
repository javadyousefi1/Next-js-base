"use client";

import { useTableState } from "@repo/table/use-table-state";
import { useTranslations } from "next-intl";

import { DataTableToolbarHost } from "@/components/data-table/data-table-toolbar-host";

import { clientInvitesSearchParams } from "../client-invites.search-params";
import { useInvitesFilters } from "./invites-filters";

/** Search (note or client name), Filters (status, deleted) and the active-filter badges (URL state only, no data). */
export function ClientInvitesToolbar() {
  const t = useTranslations("ClientInvites");
  const controls = useTableState(clientInvitesSearchParams);
  const filters = useInvitesFilters();

  return (
    <DataTableToolbarHost
      controls={controls}
      filters={filters}
      searchPlaceholder={t("searchPlaceholder")}
      variant="roomy"
    />
  );
}
