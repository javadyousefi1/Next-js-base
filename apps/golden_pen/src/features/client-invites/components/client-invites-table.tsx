"use client";

import { useTranslations } from "next-intl";

import { DataTableView } from "@/components/data-table/data-table-view";

import { useClientInvitesTable } from "../hooks/use-client-invites-table";
import { useInviteActions } from "../hooks/use-invite-actions";
import { InviteCreateButton } from "./invite-create-button";
import { useInvitesColumns } from "./invites-columns";
import { useInvitesFilters } from "./invites-filters";

export function ClientInvitesTable() {
  const t = useTranslations("ClientInvites");

  return (
    // No text search in this API: the toolbar hides the search box, so the placeholder is unused.
    <DataTableView
      table={useClientInvitesTable()}
      columns={useInvitesColumns({ actions: useInviteActions() })}
      filters={useInvitesFilters()}
      searchPlaceholder=""
      emptyTitle={t("empty")}
      emptyAction={<InviteCreateButton />}
    />
  );
}
