import { PAGE_SIZES } from "@repo/table/search-params";
import { z } from "zod";

export const PAYMENT_STATUSES = ["initiated", "paid", "failed", "expired"] as const;
export const paymentStatusSchema = z.enum(PAYMENT_STATUSES);

export type Payment = {
  id: string;
  userId: string;
  packageId: string;
  credits: number;
  amountToman: number;
  status: (typeof PAYMENT_STATUSES)[number];
  refId: string | null;
  failureReason: string | null;
  createdAt: string;
  paidAt: string | null;
};

/** The backend only filters by `userId`. */
export const paymentsListParamsSchema = z.object({
  page: z.number().int().min(1).catch(1),
  pageSize: z.number().int().min(1).max(100).catch(PAGE_SIZES[0]),
  userId: z.string().nullable().catch(null),
});
export type PaymentsListParams = z.output<typeof paymentsListParamsSchema>;
