"use client";

import { useTranslations } from "next-intl";
import type { FormEvent } from "react";
import { toast } from "sonner";

import { serverMessage } from "@/features/profile/hooks/server-message";

import { useUpdateClientMutation } from "../clients.api";
import type { ClientDetail } from "../schemas/client.schema";
import { useClientFields } from "./use-client-fields";

/** The sheet's edit form (`PUT /users` type 3): starts from the loaded client; saving keeps the sheet open. */
export function useClientEditForm(client: ClientDetail) {
  const t = useTranslations("Clients");
  const fields = useClientFields({
    type: client.type === 1 ? "1" : "2",
    displayName: client.displayName,
    nationalId: client.nationalId ?? "",
    phoneNumber: client.phoneNumber,
    email: client.email ?? "",
    address: client.address ?? "",
    referralSource: client.referralSource ?? "",
    intakeSubject: client.intakeSubject ?? "",
  });
  const mutation = useUpdateClientMutation();
  const { form } = fields;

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
    isDirty: form.formState.isDirty,
    isSubmitting: mutation.isPending,
    formError: serverMessage(mutation.error, t("errors.generic")),
    onSubmit: (event: FormEvent<HTMLFormElement>) => void submit(event),
    reset: () => form.reset(),
  };
}
