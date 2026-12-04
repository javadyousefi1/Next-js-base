import { filterParams, tableSearchParams } from "@repo/table/search-params";
import { parseAsStringLiteral } from "nuqs/server";

import { DEFAULT_INVITE_TAB, INVITE_DELETED_FILTERS, INVITE_TABS } from "./schemas/invite.schema";

/**
 * URL state of the invite links table. The API has no search and no sorting (`q`, `sortBy`,
 * `order` stay unused). The status tab is NOT a filter of the Filters drawer (`statusTabParser`),
 * so it is not counted as an active filter.
 */
export const clientInvitesSearchParams = {
  ...tableSearchParams,
  deleted: filterParams.select(INVITE_DELETED_FILTERS),
};

/** `?status=…`; the default tab (all) is left out of the URL. */
export const statusTabParser = parseAsStringLiteral(INVITE_TABS).withDefault(DEFAULT_INVITE_TAB);
