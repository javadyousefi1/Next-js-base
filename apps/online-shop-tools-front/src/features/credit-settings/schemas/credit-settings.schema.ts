import { z } from "zod";

export type CreditSettings = {
  catalogCost: number;
  generationCost: number;
  signupBonus: number;
};

export const updateCreditSettingsSchema = z.object({
  catalogCost: z.coerce.number().int().min(0).max(1_000_000),
  generationCost: z.coerce.number().int().min(0).max(1_000_000),
  signupBonus: z.coerce.number().int().min(0).max(1_000_000),
});
export type UpdateCreditSettingsInput = z.infer<typeof updateCreditSettingsSchema>;
