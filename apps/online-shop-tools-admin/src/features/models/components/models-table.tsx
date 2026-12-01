"use client";

import { DataTableView } from "@/components/data-table/data-table-view";

import { useModelsTable } from "../hooks/use-models-table";
import { useModelsColumns } from "./models-columns";

export function ModelsTable() {
  return (
    <DataTableView table={useModelsTable()} columns={useModelsColumns()} searchPlaceholder="" />
  );
}
