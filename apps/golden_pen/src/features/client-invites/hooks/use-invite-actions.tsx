"use client";

import { useCopyToClipboard } from "@repo/hooks/use-copy-to-clipboard";
import { toApiError } from "@repo/http";
import { modal } from "@repo/ui/lib/modal";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { serverMessage } from "@/features/profile/hooks/server-message";

import { useManageInviteMutation } from "../client-invites.api";
import { inviteActionsFor, type InviteAction } from "../invite-actions";
import type { InviteLink } from "../schemas/invite.schema";

/**
 * The row actions of the invite links page: copy the link, and the manage actions of the row's
 * status (`actionsFor`). Delete asks first; every success toasts, a failure toasts the server's
 * reason. `pendingId` is the link whose action runs.
 */
export function useInviteActions() {
  const t = useTranslations("ClientInvites");
  const mutation = useManageInviteMutation();
  const clipboard = useCopyToClipboard();

  const run = async (link: InviteLink, action: InviteAction) => {
    try {
      await mutation.mutateAsync({ id: link.id, action });
      toast.success(t(`actions.done.${action}`));
    } catch (error) {
      toast.error(serverMessage(toApiError(error), t("errors.generic")) ?? t("errors.generic"));
    }
  };

  const manage = async (link: InviteLink, action: InviteAction) => {
    if (action === "delete") {
      const answer = await modal.confirm(t("delete.text"), {
        variant: "destructive",
        title: t("delete.title"),
        actionButton: { type: "destructive", label: t("delete.confirm") },
      });
      if (answer !== "yes") return;
    }
    await run(link, action);
  };

  return {
    actionsFor: (link: InviteLink) => inviteActionsFor(link.status),
    manage: (link: InviteLink, action: InviteAction) => void manage(link, action),
    copy: (link: InviteLink) => {
      void clipboard
        .copy(link.inviteUrl)
        .then((copied) => copied && toast.success(t("actions.copied")));
    },
    pendingId: mutation.isPending ? (mutation.variables?.id ?? null) : null,
  };
}
