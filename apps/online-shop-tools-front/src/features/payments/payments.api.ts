import { z } from "zod";

import { paginatedResponse, toBackendPage } from "@/lib/backend-envelope";
import { useApiQuery } from "@/lib/query/api-hooks";

import { paymentStatusSchema, type PaymentsListParams } from "./schemas/payment.schema";

/** The ONLY file that knows the backend's admin payments API. */
export const PAYMENTS_ENDPOINT = "/admin/payments";

export function toBackendListQuery(params: PaymentsListParams) {
  return { ...toBackendPage(params), userId: params.userId || undefined };
}

const backendPaymentSchema = z.object({
  id: z.string(),
  userId: z.string(),
  packageId: z.string(),
  credits: z.number().int(),
  amountToman: z.number().int(),
  status: paymentStatusSchema,
  refId: z.string().nullable(),
  failureReason: z.string().nullable(),
  createdAt: z.string(),
  paidAt: z.string().nullable(),
});

export const paymentsListResponse = paginatedResponse(backendPaymentSchema);

export const paymentsKeys = {
  list: (params: PaymentsListParams) => ["payments", "list", params] as const,
};

export const usePaymentsListQuery = (params: PaymentsListParams) =>
  useApiQuery({
    key: paymentsKeys.list(params),
    url: PAYMENTS_ENDPOINT,
    params: toBackendListQuery(params),
    schema: paymentsListResponse,
    keepPrevious: true,
    staleTime: 15_000,
  });
