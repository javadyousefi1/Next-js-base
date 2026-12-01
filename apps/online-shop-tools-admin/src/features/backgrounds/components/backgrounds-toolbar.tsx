"use client";

import { useTableState } from "@repo/table/use-table-state";
import { useTranslations } from "next-intl";

import { DataTableToolbarHost } from "@/components/data-table/data-table-toolbar-host";

import { backgroundsSearchParams } from "../backgrounds.search-params";
import { useBackgroundsFilters } from "./backgrounds-filters";

/** No text search on this API: only the Filters button (`name`). */
export function BackgroundsToolbar() {
  const t = useTranslations("Backgrounds");
  const controls = useTableState(backgroundsSearchParams);
  const filters = useBackgroundsFilters();

  return (
    <DataTableToolbarHost
      controls={controls}
      filters={filters}
      searchPlaceholder={t("searchPlaceholder")}
      search={false}
    />
  );
}
