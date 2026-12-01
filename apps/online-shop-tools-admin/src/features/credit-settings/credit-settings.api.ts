import { z } from "zod";

import { envelope } from "@/lib/backend-envelope";
import { useApiMutation, useApiQuery } from "@/lib/query/api-hooks";

import type { UpdateCreditSettingsInput } from "./schemas/credit-settings.schema";

/** The ONLY file that knows the backend's credit-settings API: catalog/generation cost, signup bonus. */
export const CREDIT_SETTINGS_ENDPOINT = "/admin/credit-settings";

const creditSettingsResponse = envelope(
  z.object({
    catalogCost: z.number().int(),
    generationCost: z.number().int(),
    signupBonus: z.number().int(),
  }),
);

export const creditSettingsKeys = {
  all: ["creditSettings"] as const,
};

export const useCreditSettingsQuery = () =>
  useApiQuery({
    key: creditSettingsKeys.all,
    url: CREDIT_SETTINGS_ENDPOINT,
    schema: creditSettingsResponse,
    staleTime: 30_000,
  });

/** New costs apply to new requests only; requests already made keep what they were charged. */
export const useUpdateCreditSettingsMutation = () =>
  useApiMutation({
    method: "PATCH",
    url: CREDIT_SETTINGS_ENDPOINT,
    body: (input: UpdateCreditSettingsInput) => input,
    schema: creditSettingsResponse,
    invalidates: [creditSettingsKeys.all],
    silent: true,
  });
