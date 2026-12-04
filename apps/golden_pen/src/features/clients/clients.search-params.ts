import { filterParams, tableSearchParams } from "@repo/table/search-params";

import { CLIENT_PERIODS, CLIENT_TYPES, CLIENT_VIEWS } from "./schemas/client.schema";

/**
 * URL state of the clients table. Used by `useClientsTable`, the summary cards and the toolbar
 * (browser). Filter keys are the filter ids. The API has no sorting (`sortBy`/`order` stay unused).
 */
export const clientsSearchParams = {
  ...tableSearchParams,
  type: filterParams.select(CLIENT_TYPES),
  period: filterParams.select(CLIENT_PERIODS),
  view: filterParams.select(CLIENT_VIEWS),
};
