"use client";

import { useModalClose } from "@repo/ui/hooks/use-modal-close";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { useInviteDialog } from "@/features/client-invites/hooks/use-invite-dialog";
import { serverMessage } from "@/lib/http/server-message";

import { isInvitationRequired, useCreateClientMutation } from "../clients.api";
import { inviteDefaultsFor } from "../invite-defaults";
import type { ClientFormInput } from "../schemas/client.schema";
import { useClientFields } from "./use-client-fields";

const EMPTY_CLIENT: ClientFormInput = {
  type: "1",
  displayName: "",
  nationalId: "",
  phoneNumber: "",
  email: "",
  address: "",
  referralSource: "",
  intakeSubject: "",
};

/**
 * The «موکل جدید» form inside `modal.open`. A phone that already has an account is answered with
 * `Users.InvitationRequired`: `invitationRequired` is then true and `openInvite` swaps this modal for
 * the invite dialog prefilled with the client's name and phone.
 */
export function useCreateClientForm() {
  const t = useTranslations("Clients");
  const close = useModalClose();
  const invite = useInviteDialog();
  const fields = useClientFields(EMPTY_CLIENT);
  // The address is optional and rarely known at intake: it stays behind «افزودن آدرس».
  const [showAddress, setShowAddress] = useState(false);
  const mutation = useCreateClientMutation();
  const error = mutation.error;
  const invitationRequired = isInvitationRequired(error);

  const submit = fields.form.handleSubmit((values) =>
    mutation.mutate(values, {
      onSuccess: () => {
        toast.success(t("create.done", { name: values.displayName }));
        close(true);
      },
    }),
  );

  return {
    fields,
    showAddress,
    addAddress: () => setShowAddress(true),
    invitationRequired,
    formError: invitationRequired ? null : serverMessage(error, t("errors.generic")),
    isSubmitting: mutation.isPending,
    onSubmit: (event: FormEvent<HTMLFormElement>) => void submit(event),
    cancel: () => close(),
    openInvite: () => {
      const { type, displayName, phoneNumber } = fields.form.getValues();
      close();
      invite.open(inviteDefaultsFor({ type, displayName, phoneNumber }));
    },
  };
}
