"use client";

import { toTableController } from "@repo/table/to-table-controller";
import { useTableState } from "@repo/table/use-table-state";

import { useInviteLinksListQuery } from "../client-invites.api";
import { clientInvitesSearchParams } from "../client-invites.search-params";

/** URL state → invite links query → everything the data-table components need. */
export function useClientInvitesTable() {
  const { params, ...controls } = useTableState(clientInvitesSearchParams);
  return toTableController(
    controls,
    useInviteLinksListQuery({
      page: params.page,
      pageSize: params.pageSize,
      q: params.q,
      status: params.status,
      deleted: params.deleted,
    }),
  );
}
