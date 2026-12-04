"use client";

import { useTableState } from "@repo/table/use-table-state";
import { useTranslations } from "next-intl";

import { DataTableToolbarHost } from "@/components/data-table/data-table-toolbar-host";

import { clientsSearchParams } from "../clients.search-params";
import { useClientsFilters } from "./clients-filters";

/** Search, Filters and the active-filter badges of the clients table (URL state only, no data). */
export function ClientsToolbar() {
  const t = useTranslations("Clients");
  const controls = useTableState(clientsSearchParams);
  const filters = useClientsFilters();

  return (
    <DataTableToolbarHost
      controls={controls}
      filters={filters}
      searchPlaceholder={t("searchPlaceholder")}
      variant="roomy"
    />
  );
}
