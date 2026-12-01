"use client";

import { useTableState } from "@repo/table/use-table-state";
import { useTranslations } from "next-intl";

import { DataTableToolbarHost } from "@/components/data-table/data-table-toolbar-host";

import { posesSearchParams } from "../poses.search-params";
import { usePosesFilters } from "./poses-filters";

/** No text search on this API: only the Filters button (`name`). */
export function PosesToolbar() {
  const t = useTranslations("Poses");
  const controls = useTableState(posesSearchParams);
  const filters = usePosesFilters();

  return (
    <DataTableToolbarHost
      controls={controls}
      filters={filters}
      searchPlaceholder={t("searchPlaceholder")}
      search={false}
    />
  );
}
