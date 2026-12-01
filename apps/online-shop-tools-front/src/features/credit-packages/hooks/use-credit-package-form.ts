"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useModalClose } from "@repo/ui/hooks/use-modal-close";
import { useTranslations } from "next-intl";
import type { FormEvent } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { useCreateCreditPackageMutation } from "../credit-packages.api";
import { createCreditPackageSchema } from "../schemas/credit-package.schema";

type FormValues = z.input<typeof createCreditPackageSchema>;

const VALIDATION_KEYS = ["nameRequired", "creditsInvalid", "priceInvalid"] as const;

/** The create-package form inside `modal.open`. */
export function useCreditPackageForm() {
  // react-hook-form keeps mutable state in refs; opt this hook out of React Compiler memoization.
  "use no memo";

  const t = useTranslations("CreditPackages");
  const close = useModalClose();
  const form = useForm<FormValues, unknown, z.output<typeof createCreditPackageSchema>>({
    resolver: zodResolver(createCreditPackageSchema),
    defaultValues: { name: "", credits: 100, priceToman: 50_000 },
  });
  const create = useCreateCreditPackageMutation();

  const submit = form.handleSubmit((values) => create.mutate(values, { onSuccess: close }));

  const fieldError = (message: string | undefined) => {
    const key = VALIDATION_KEYS.find((candidate) => candidate === message);
    return key ? t(`form.validation.${key}`) : undefined;
  };

  return {
    register: form.register,
    onSubmit: (event: FormEvent<HTMLFormElement>) => void submit(event),
    nameError: fieldError(form.formState.errors.name?.message),
    creditsError: fieldError(form.formState.errors.credits?.message),
    priceError: fieldError(form.formState.errors.priceToman?.message),
    formError: create.error ? t("form.error", { message: create.error.message }) : null,
    isSubmitting: create.isPending,
    cancel: () => close(),
  };
}
