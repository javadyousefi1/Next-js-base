import { z } from "zod";

import { paginatedResponse, toBackendPage } from "@/lib/backend-envelope";
import { useApiQuery } from "@/lib/query/api-hooks";

import {
  transactionTypeSchema,
  type WalletTransactionsListParams,
} from "./schemas/wallet-transaction.schema";

/** The ONLY file that knows the backend's admin wallet-transactions API. */
export const WALLET_TRANSACTIONS_ENDPOINT = "/admin/wallet-transactions";

export function toBackendListQuery(params: WalletTransactionsListParams) {
  return { ...toBackendPage(params), userId: params.userId || undefined };
}

const backendTransactionSchema = z.object({
  id: z.string(),
  userId: z.string(),
  amount: z.number().int(),
  balanceAfter: z.number().int(),
  type: transactionTypeSchema,
  referenceType: z.string().nullable(),
  referenceId: z.string().nullable(),
  note: z.string().nullable(),
  createdAt: z.string(),
});

export const walletTransactionsListResponse = paginatedResponse(backendTransactionSchema);

export const walletTransactionsKeys = {
  list: (params: WalletTransactionsListParams) => ["walletTransactions", "list", params] as const,
};

export const useWalletTransactionsListQuery = (params: WalletTransactionsListParams) =>
  useApiQuery({
    key: walletTransactionsKeys.list(params),
    url: WALLET_TRANSACTIONS_ENDPOINT,
    params: toBackendListQuery(params),
    schema: walletTransactionsListResponse,
    keepPrevious: true,
    staleTime: 15_000,
  });
