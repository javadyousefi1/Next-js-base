"use client";

import { useTranslations } from "next-intl";

import { DataTableView } from "@/components/data-table/data-table-view";

import { useClientInvitesTable } from "../hooks/use-client-invites-table";
import { useInviteActions } from "../hooks/use-invite-actions";
import { ClientInvitesFooter } from "./client-invites-footer";
import { InviteCreateButton } from "./invite-create-button";
import { useInvitesColumns } from "./invites-columns";
import { useInvitesFilters } from "./invites-filters";

export function ClientInvitesTable() {
  const t = useTranslations("ClientInvites");

  return (
    <DataTableView
      table={useClientInvitesTable()}
      columns={useInvitesColumns({ actions: useInviteActions() })}
      filters={useInvitesFilters()}
      searchPlaceholder={t("searchPlaceholder")}
      variant="roomy"
      footer={<ClientInvitesFooter />}
      emptyTitle={t("empty")}
      emptyAction={<InviteCreateButton />}
    />
  );
}
