"use client";

import { useTableState } from "@repo/table/use-table-state";

import { DataTableToolbarHost } from "@/components/data-table/data-table-toolbar-host";

import { clientInvitesSearchParams } from "../client-invites.search-params";
import { InviteStatusTabs } from "./invite-status-tabs";
import { useInvitesFilters } from "./invites-filters";

/** Status tabs, Filters and the active-filter badges (URL state only; no search box in this API). */
export function ClientInvitesToolbar() {
  const controls = useTableState(clientInvitesSearchParams);
  const filters = useInvitesFilters();

  return (
    <div className="flex flex-col gap-3">
      <InviteStatusTabs />
      <DataTableToolbarHost
        controls={controls}
        filters={filters}
        searchPlaceholder=""
        search={false}
      />
    </div>
  );
}
