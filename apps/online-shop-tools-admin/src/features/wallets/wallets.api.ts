import { z } from "zod";

import { envelope } from "@/lib/backend-envelope";
import { useApiMutation, useApiQuery } from "@/lib/query/api-hooks";

import type { AdjustWalletInput } from "./schemas/wallet.schema";

/** The ONLY file that knows the backend's admin wallet-lookup API. */
export const ADMIN_WALLETS_ENDPOINT = "/admin/wallets";

const walletResponse = envelope(
  z.object({
    userId: z.string(),
    balance: z.number().int(),
    costs: z.object({ catalog: z.number().int(), generation: z.number().int() }),
  }),
);

export const walletsKeys = {
  detail: (userId: string) => ["wallets", "detail", userId] as const,
};

/** `userId` empty disables the query: nothing is looked up before a search. */
export const useWalletQuery = (userId: string) =>
  useApiQuery({
    key: walletsKeys.detail(userId),
    url: `${ADMIN_WALLETS_ENDPOINT}/${userId}`,
    schema: walletResponse,
    enabled: userId.length > 0,
  });

/** Adds (positive) or takes (negative) credits; the backend never lets the balance go below zero. */
export const useAdjustWalletMutation = (userId: string) =>
  useApiMutation({
    method: "POST",
    url: `${ADMIN_WALLETS_ENDPOINT}/${userId}/adjust`,
    body: (input: AdjustWalletInput) => input,
    schema: walletResponse,
    invalidates: [walletsKeys.detail(userId)],
    silent: true,
  });
