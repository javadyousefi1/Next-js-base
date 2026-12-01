"use client";

import { modal } from "@repo/ui/lib/modal";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import type { User } from "../schemas/user.schema";
import { useDeactivateUserMutation } from "../users.api";

/** Row actions of the users table: deactivate, with a confirm dialog. */
export function useUserActions() {
  const t = useTranslations("Users");
  const deactivate = useDeactivateUserMutation();

  const confirmDeactivate = async (user: User) => {
    const answer = await modal.confirm(t("deactivate.text", { name: user.name || user.phone }), {
      variant: "destructive",
      title: t("deactivate.title"),
      actionButton: { type: "destructive", label: t("deactivate.action") },
      onAction: async (action) => {
        if (action === "yes") await deactivate.mutateAsync(user.id);
      },
    });
    if (answer === "yes") toast.success(t("deactivate.success"));
  };

  return { deactivate: (user: User) => void confirmDeactivate(user) };
}
