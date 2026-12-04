"use client";

import { toPersianDigits } from "@repo/jalali";
import { useTranslations } from "next-intl";
import type { FormEvent } from "react";
import { toast } from "sonner";

import { serverMessage } from "@/lib/http/server-message";

import { useUpdateClientMutation } from "../clients.api";
import { CLIENT_TYPES, type ClientDetail } from "../schemas/client.schema";
import { useClientFields } from "./use-client-fields";

/** Message keys (`Clients.referral.*`) of the «نحوه آشنایی» choices; the saved value is their text. */
const REFERRAL_KEYS = ["acquaintance", "site", "invite", "phone"] as const;

/** The sheet's edit form (`PUT /users` type 3): starts from the loaded client; saving keeps the sheet open. */
export function useClientEditForm(client: ClientDetail) {
  const t = useTranslations("Clients");
  const fields = useClientFields({
    type: client.type === 1 ? "1" : "2",
    displayName: client.displayName,
    nationalId: toPersianDigits(client.nationalId ?? ""),
    phoneNumber: toPersianDigits(client.phoneNumber),
    email: client.email ?? "",
    address: client.address ?? "",
    referralSource: client.referralSource ?? "",
    intakeSubject: client.intakeSubject ?? "",
  });
  const mutation = useUpdateClientMutation();
  const { form } = fields;

  const typeItems = CLIENT_TYPES.map((value) => ({ value, label: t(`types.${value}`) }));
  const referralItems = REFERRAL_KEYS.map((key) => t(`referral.${key}`)).map((label) => ({
    value: label,
    label,
  }));
  // A source typed elsewhere (e.g. through the API) stays selectable.
  if (
    client.referralSource &&
    !referralItems.some((item) => item.value === client.referralSource)
  ) {
    referralItems.push({ value: client.referralSource, label: client.referralSource });
  }

  const submit = form.handleSubmit((values) =>
    mutation.mutate(
      { userId: client.id, values },
      {
        onSuccess: () => {
          toast.success(t("edit.done"));
          // The saved values are the new baseline: the form is clean again.
          form.reset(form.getValues());
        },
      },
    ),
  );

  return {
    fields,
    typeItems,
    referralItems,
    isDirty: form.formState.isDirty,
    isSubmitting: mutation.isPending,
    formError: serverMessage(mutation.error, t("errors.generic")),
    onSubmit: (event: FormEvent<HTMLFormElement>) => void submit(event),
    reset: () => form.reset(),
  };
}
