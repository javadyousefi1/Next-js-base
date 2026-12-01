import { filterParams, tableSearchParams } from "@repo/table/search-params";
import { createLoader } from "nuqs/server";

import { USER_ROLES, VERIFICATIONS } from "./schemas/user.schema";

/**
 * URL state of the users table. Used by `useUsersTable` and the toolbar (browser). The API has
 * no sorting (`sortBy`/`order` stay unused).
 */
export const usersSearchParams = {
  ...tableSearchParams,
  role: filterParams.select(USER_ROLES),
  verification: filterParams.select(VERIFICATIONS),
};

export const loadUsersSearchParams = createLoader(usersSearchParams);
