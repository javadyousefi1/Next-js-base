"use client";

import { modal } from "@repo/ui/lib/modal";
import { useTranslations } from "next-intl";

import { InviteForm } from "../components/invite-form";
import type { InviteDefaults } from "./use-invite-form";

/** Opens the «لینک دعوت جدید» form in a modal (it closes itself), optionally prefilled. */
export function useInviteDialog() {
  const t = useTranslations("ClientInvites");

  return {
    open: (defaults: InviteDefaults = {}) =>
      void modal.open(<InviteForm defaults={defaults} />, {
        title: t("form.title"),
        description: t("form.description"),
      }),
  };
}
