import { z } from "zod";

export type CreditPackage = {
  id: string;
  name: string;
  credits: number;
  priceToman: number;
  active: boolean;
  createdAt: string;
};

export const createCreditPackageSchema = z.object({
  name: z.string().trim().min(1, { error: "nameRequired" }).max(100),
  credits: z.coerce.number().int().min(1, { error: "creditsInvalid" }).max(1_000_000),
  priceToman: z.coerce.number().int().min(1000, { error: "priceInvalid" }).max(100_000_000),
});
export type CreateCreditPackageInput = z.infer<typeof createCreditPackageSchema>;
