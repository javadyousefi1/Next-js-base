"use client";

import { DataTableView } from "@/components/data-table/data-table-view";

import { useCatalogItemsTable } from "../hooks/use-catalog-items-table";
import { useCatalogItemsColumns } from "./catalog-items-columns";
import { useCatalogItemsFilters } from "./catalog-items-filters";

export function CatalogItemsTable() {
  return (
    <DataTableView
      table={useCatalogItemsTable()}
      columns={useCatalogItemsColumns()}
      filters={useCatalogItemsFilters()}
      searchPlaceholder=""
    />
  );
}
