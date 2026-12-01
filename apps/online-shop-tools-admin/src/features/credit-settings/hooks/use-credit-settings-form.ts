"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import type { FormEvent } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";

import { useCreditSettingsQuery, useUpdateCreditSettingsMutation } from "../credit-settings.api";
import { updateCreditSettingsSchema } from "../schemas/credit-settings.schema";

type FormValues = z.input<typeof updateCreditSettingsSchema>;

/** Loads the current costs and lets the admin change them. */
export function useCreditSettingsForm() {
  // react-hook-form keeps mutable state in refs; opt this hook out of React Compiler memoization.
  "use no memo";

  const t = useTranslations("CreditSettings");
  const query = useCreditSettingsQuery();
  const update = useUpdateCreditSettingsMutation();

  const form = useForm<FormValues, unknown, z.output<typeof updateCreditSettingsSchema>>({
    resolver: zodResolver(updateCreditSettingsSchema),
    // Resyncs whenever the loaded settings change (e.g. after a successful save).
    values: query.data,
  });

  const submit = form.handleSubmit((values) =>
    update.mutate(values, { onSuccess: () => toast.success(t("saved")) }),
  );

  return {
    isLoading: query.isPending,
    isError: query.isError,
    retry: () => void query.refetch(),
    register: form.register,
    onSubmit: (event: FormEvent<HTMLFormElement>) => void submit(event),
    isSubmitting: update.isPending,
  };
}
