import { z } from "zod";

export type Wallet = {
  userId: string;
  balance: number;
  costs: { catalog: number; generation: number };
};

export const adjustWalletSchema = z.object({
  amount: z.coerce
    .number()
    .int()
    .refine((value) => value !== 0, { error: "amountRequired" })
    .refine((value) => value >= -1_000_000 && value <= 1_000_000, { error: "amountInvalid" }),
  note: z.string().trim().min(1, { error: "noteRequired" }).max(500),
});
export type AdjustWalletInput = z.infer<typeof adjustWalletSchema>;
