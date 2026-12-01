import { z } from "zod";

import { envelope } from "@/lib/backend-envelope";
import { useApiMutation, useApiQuery } from "@/lib/query/api-hooks";

import type { CreateCreditPackageInput } from "./schemas/credit-package.schema";

/** The ONLY file that knows the backend's credit-packages API. Not paginated: there are only ever a few. */
export const CREDIT_PACKAGES_ENDPOINT = "/admin/credit-packages";

const backendPackageSchema = z.object({
  id: z.string(),
  name: z.string(),
  credits: z.number().int(),
  priceToman: z.number().int(),
  active: z.boolean(),
  createdAt: z.string(),
});

export const creditPackagesListResponse = envelope(z.array(backendPackageSchema));
const creditPackageResponse = envelope(backendPackageSchema);

export const creditPackagesKeys = {
  all: ["creditPackages"] as const,
  list: () => ["creditPackages", "list"] as const,
};

export const useCreditPackagesQuery = () =>
  useApiQuery({
    key: creditPackagesKeys.list(),
    url: CREDIT_PACKAGES_ENDPOINT,
    schema: creditPackagesListResponse,
    staleTime: 30_000,
  });

export const useCreateCreditPackageMutation = () =>
  useApiMutation({
    method: "POST",
    url: CREDIT_PACKAGES_ENDPOINT,
    body: (input: CreateCreditPackageInput) => input,
    schema: creditPackageResponse,
    invalidates: [creditPackagesKeys.all],
  });

/** Toggles `active`; started purchases keep what they were charged either way. */
export const useSetCreditPackageActiveMutation = () =>
  useApiMutation({
    method: "PATCH",
    url: ({ id }: { id: string; active: boolean }) => `${CREDIT_PACKAGES_ENDPOINT}/${id}`,
    body: ({ active }) => ({ active }),
    schema: creditPackageResponse,
    invalidates: [creditPackagesKeys.all],
  });
