"use client";

import { toTableController } from "@repo/table/to-table-controller";
import { useTableState } from "@repo/table/use-table-state";

import { useInviteLinksListQuery } from "../client-invites.api";
import { clientInvitesSearchParams } from "../client-invites.search-params";
import { useInviteStatusTab } from "./use-invite-status-tab";

/** URL state + status tab → invite links query → everything the data-table components need. */
export function useClientInvitesTable() {
  const { params, ...controls } = useTableState(clientInvitesSearchParams);
  const tab = useInviteStatusTab();
  return toTableController(
    controls,
    useInviteLinksListQuery({
      page: params.page,
      pageSize: params.pageSize,
      deleted: params.deleted,
      status: tab.value,
    }),
  );
}
