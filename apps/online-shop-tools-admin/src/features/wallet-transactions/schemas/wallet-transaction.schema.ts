import { PAGE_SIZES } from "@repo/table/search-params";
import { z } from "zod";

export const TRANSACTION_TYPES = [
  "signup_bonus",
  "purchase",
  "charge",
  "refund",
  "admin_adjustment",
] as const;
export const transactionTypeSchema = z.enum(TRANSACTION_TYPES);

export type WalletTransaction = {
  id: string;
  userId: string;
  amount: number;
  balanceAfter: number;
  type: (typeof TRANSACTION_TYPES)[number];
  referenceType: string | null;
  referenceId: string | null;
  note: string | null;
  createdAt: string;
};

/** The backend only filters by `userId` (no `type` filter yet). */
export const walletTransactionsListParamsSchema = z.object({
  page: z.number().int().min(1).catch(1),
  pageSize: z.number().int().min(1).max(100).catch(PAGE_SIZES[0]),
  userId: z.string().nullable().catch(null),
});
export type WalletTransactionsListParams = z.output<typeof walletTransactionsListParamsSchema>;
