"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm, useWatch } from "react-hook-form";

import {
  clientFormSchema,
  type ClientFormInput,
  type ClientFormValues,
} from "../schemas/client.schema";

/** zod messages of `clientFormSchema` are keys of `Clients.validation`. */
const VALIDATION_KEYS = [
  "nameRequired",
  "phoneInvalid",
  "nationalIdInvalid",
  "companyIdInvalid",
  "emailInvalid",
  "tooLong",
] as const;

/**
 * The client form shared by the create dialog and the details sheet: react-hook-form + zod, the
 * type-dependent labels and the translated field errors.
 */
export function useClientFields(defaultValues: ClientFormInput) {
  // react-hook-form keeps mutable state in refs; opt this hook out of React Compiler memoization.
  "use no memo";

  const t = useTranslations("Clients");
  const form = useForm<ClientFormInput, unknown, ClientFormValues>({
    resolver: zodResolver(clientFormSchema),
    defaultValues,
  });
  const type = useWatch({ control: form.control, name: "type" });
  const referralSource = useWatch({ control: form.control, name: "referralSource" });
  const isIndividual = type === "1";

  const fieldError = (name: keyof ClientFormInput) => {
    const message = form.formState.errors[name]?.message;
    const key = VALIDATION_KEYS.find((candidate) => candidate === message);
    return key ? t(`validation.${key}`) : undefined;
  };

  /** A select's choice into the form (`register` can't drive it). */
  const choose = (name: "type" | "referralSource", value: string | null) =>
    form.setValue(name, value ?? "", {
      shouldDirty: true,
      shouldValidate: form.formState.isSubmitted,
    });

  return {
    form,
    register: form.register,
    type,
    referralSource: referralSource ?? "",
    chooseType: (value: string | null) => choose("type", value),
    chooseReferralSource: (value: string | null) => choose("referralSource", value),
    labels: {
      name: isIndividual ? t("form.personName") : t("form.companyName"),
      namePlaceholder: isIndividual
        ? t("form.personNamePlaceholder")
        : t("form.companyNamePlaceholder"),
      nationalId: isIndividual ? t("form.nationalId") : t("form.companyId"),
      nationalIdPlaceholder: isIndividual
        ? t("form.nationalIdPlaceholder")
        : t("form.companyIdPlaceholder"),
    },
    errors: {
      displayName: fieldError("displayName"),
      nationalId: fieldError("nationalId"),
      phoneNumber: fieldError("phoneNumber"),
      email: fieldError("email"),
      address: fieldError("address"),
      referralSource: fieldError("referralSource"),
      intakeSubject: fieldError("intakeSubject"),
    },
  };
}
