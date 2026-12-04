"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useModalClose } from "@repo/ui/hooks/use-modal-close";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import { serverMessage } from "@/lib/http/server-message";

import { useCreateInviteMutation } from "../client-invites.api";
import {
  EXPIRES_DEFAULT,
  inviteFormSchema,
  type CreatedInvite,
  type InviteFormInput,
  type InviteFormValues,
} from "../schemas/invite.schema";

/** What the dialog starts with (e.g. a client's name and phone from the «موکل جدید» form). */
export type InviteDefaults = Partial<
  Pick<InviteFormInput, "firstName" | "lastName" | "phoneNumber">
>;

/** zod messages of `inviteFormSchema` (and `phoneNumberSchema`) are keys of `ClientInvites.validation`. */
const VALIDATION_KEYS = [
  "firstNameRequired",
  "phoneInvalid",
  "phoneRequired",
  "expiresInvalid",
  "noteTooLong",
] as const;

const emptyForm = (defaults: InviteDefaults): InviteFormInput => ({
  firstName: defaults.firstName ?? "",
  lastName: defaults.lastName ?? "",
  phoneNumber: defaults.phoneNumber ?? "",
  expiresInDays: String(EXPIRES_DEFAULT),
  note: "",
});

/**
 * The create form inside `modal.open`: react-hook-form + zod. On success the modal stays open and
 * `created` holds the new link for the result step; `another` goes back to an empty form.
 */
export function useInviteForm(defaults: InviteDefaults) {
  // react-hook-form keeps mutable state in refs; opt this hook out of React Compiler memoization.
  "use no memo";

  const t = useTranslations("ClientInvites");
  const close = useModalClose();
  const [created, setCreated] = useState<CreatedInvite | null>(null);
  const form = useForm<InviteFormInput, unknown, InviteFormValues>({
    resolver: zodResolver(inviteFormSchema),
    defaultValues: emptyForm(defaults),
  });
  const mutation = useCreateInviteMutation();
  const days = Number(useWatch({ control: form.control, name: "expiresInDays" }));
  // A named link (from «موکل جدید», whose phone already has an account) shows the invitee fields; the plain dialog has none.
  const [showInvitee] = useState(Boolean(defaults.phoneNumber));

  const submit = form.handleSubmit((values) => mutation.mutate(values, { onSuccess: setCreated }));
  const fieldError = (name: keyof InviteFormInput) => {
    const message = form.formState.errors[name]?.message;
    const key = VALIDATION_KEYS.find((candidate) => candidate === message);
    return key ? t(`validation.${key}`) : undefined;
  };

  return {
    created,
    days,
    pickDays: (value: number) =>
      form.setValue("expiresInDays", String(value), { shouldDirty: true }),
    showInvitee,
    register: form.register,
    errors: {
      firstName: fieldError("firstName"),
      phoneNumber: fieldError("phoneNumber"),
      note: fieldError("note"),
    },
    // 400/409: the server's reason (e.g. the phone already has an account).
    formError: serverMessage(mutation.error, t("errors.generic")),
    isSubmitting: mutation.isPending,
    onSubmit: (event: FormEvent<HTMLFormElement>) => void submit(event),
    cancel: () => close(),
    another: () => {
      mutation.reset();
      setCreated(null);
      form.reset(emptyForm({}));
    },
  };
}
