import { filterParams, tableSearchParams } from "@repo/table/search-params";
import { createLoader } from "nuqs/server";

/** URL state of the wallet-transactions table. No text search: only the `userId` filter. */
export const paymentsSearchParams = {
  ...tableSearchParams,
  userId: filterParams.text(),
};

export const loadPaymentsSearchParams = createLoader(paymentsSearchParams);
