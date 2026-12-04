import { filterParams, tableSearchParams } from "@repo/table/search-params";

import { INVITE_DELETED_FILTERS, INVITE_STATUS_FILTERS } from "./schemas/invite.schema";

/**
 * URL state of the invite links table: `q` is the search (note or client name, API `SearchKey`),
 * `status` and `deleted` are the drawer's filters. The API has no sorting (`sortBy`/`order` stay unused).
 */
export const clientInvitesSearchParams = {
  ...tableSearchParams,
  status: filterParams.select(INVITE_STATUS_FILTERS),
  deleted: filterParams.select(INVITE_DELETED_FILTERS),
};
