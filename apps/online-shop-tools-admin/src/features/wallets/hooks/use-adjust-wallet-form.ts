"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import type { FormEvent } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";

import { adjustWalletSchema } from "../schemas/wallet.schema";
import { useAdjustWalletMutation } from "../wallets.api";

const VALIDATION_KEYS = ["amountRequired", "amountInvalid", "noteRequired"] as const;
type FormValues = z.input<typeof adjustWalletSchema>;

export function useAdjustWalletForm(userId: string) {
  // react-hook-form keeps mutable state in refs; opt this hook out of React Compiler memoization.
  "use no memo";

  const t = useTranslations("Wallets");
  const form = useForm<FormValues, unknown, z.output<typeof adjustWalletSchema>>({
    resolver: zodResolver(adjustWalletSchema),
    defaultValues: { amount: 0, note: "" },
  });
  const adjust = useAdjustWalletMutation(userId);

  const submit = form.handleSubmit((values) =>
    adjust.mutate(values, {
      onSuccess: () => {
        toast.success(t("adjust.success"));
        form.reset({ amount: 0, note: "" });
      },
    }),
  );

  const fieldError = (message: string | undefined) => {
    const key = VALIDATION_KEYS.find((candidate) => candidate === message);
    return key ? t(`adjust.validation.${key}`) : undefined;
  };

  return {
    register: form.register,
    onSubmit: (event: FormEvent<HTMLFormElement>) => void submit(event),
    amountError: fieldError(form.formState.errors.amount?.message),
    noteError: fieldError(form.formState.errors.note?.message),
    formError: adjust.error ? t("adjust.error", { message: adjust.error.message }) : null,
    isSubmitting: adjust.isPending,
  };
}
