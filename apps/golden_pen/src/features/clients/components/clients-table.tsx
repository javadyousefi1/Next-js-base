"use client";

import { useTranslations } from "next-intl";

import { DataTableView } from "@/components/data-table/data-table-view";

import { useClientActions } from "../hooks/use-client-actions";
import { useClientSheet } from "../hooks/use-client-sheet";
import { useClientsTable } from "../hooks/use-clients-table";
import { ClientCreateButton } from "./client-create-button";
import { ClientSheet } from "./client-sheet";
import { useClientsColumns } from "./clients-columns";
import { useClientsFilters } from "./clients-filters";

export function ClientsTable() {
  const t = useTranslations("Clients");
  const actions = useClientActions();
  const sheet = useClientSheet();

  return (
    <DataTableView
      table={useClientsTable()}
      columns={useClientsColumns({ actions, onOpen: sheet.open })}
      filters={useClientsFilters()}
      searchPlaceholder={t("searchPlaceholder")}
      variant="roomy"
      totalText={(range) => t("range", range)}
      emptyTitle={t("empty")}
      emptyAction={<ClientCreateButton />}
    >
      <ClientSheet sheet={sheet} actions={actions} />
    </DataTableView>
  );
}
