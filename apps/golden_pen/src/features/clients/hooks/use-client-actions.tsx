"use client";

import { toApiError } from "@repo/http";
import { modal } from "@repo/ui/lib/modal";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { DESIGN_DIALOG_CLASS } from "@/components/feedback/dialog-design";
import { serverMessage } from "@/lib/http/server-message";

import { useManageClientMutation, type ManageClientAction } from "../clients.api";
import { ClientCreateForm } from "../components/client-create-form";
import type { Client } from "../schemas/client.schema";

/**
 * The client actions of the clients page (one instance, shared by the rows and the sheet): the
 * create modal, remove (asks first) and restore. A failed action shows the server's reason (the
 * confirm modal for remove, a toast for restore). `pendingId` is the client whose action runs.
 */
export function useClientActions() {
  const t = useTranslations("Clients");
  const mutation = useManageClientMutation();

  const reason = (error: unknown) => serverMessage(toApiError(error), t("errors.generic"));

  /** Runs the mutation; a failure becomes an `Error` with the Persian text the modal shows. */
  const run = async (client: Client, action: ManageClientAction) => {
    try {
      await mutation.mutateAsync({ userId: client.id, action });
    } catch (error) {
      throw new Error(reason(error) ?? t("errors.generic"), { cause: error });
    }
  };

  /** Resolves true when the client was removed. */
  const remove = async (client: Client) => {
    const answer = await modal.confirm(t("remove.text", { name: client.displayName }), {
      variant: "destructive",
      title: t("remove.title"),
      actionButton: { type: "destructive", label: t("remove.confirm") },
      onAction: async (action) => {
        if (action === "yes") await run(client, "remove");
      },
    });
    if (answer === "yes") toast.success(t("remove.done", { name: client.displayName }));
    return answer === "yes";
  };

  const restore = async (client: Client) => {
    try {
      await run(client, "restore");
      toast.success(t("restore.done", { name: client.displayName }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("errors.generic"));
    }
  };

  return {
    create: () =>
      void modal.open(<ClientCreateForm />, { size: "lg", className: DESIGN_DIALOG_CLASS }),
    remove,
    restore: (client: Client) => void restore(client),
    pendingId: mutation.isPending ? (mutation.variables?.userId ?? null) : null,
  };
}
