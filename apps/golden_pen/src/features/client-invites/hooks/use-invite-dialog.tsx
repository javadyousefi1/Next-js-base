"use client";

import { modal } from "@repo/ui/lib/modal";

import { DESIGN_DIALOG_CLASS } from "@/components/feedback/dialog-design";

import { InviteForm } from "../components/invite-form";
import type { InviteDefaults } from "./use-invite-form";

/** Opens the «لینک دعوت جدید» form in a modal (it closes itself), optionally prefilled. */
export function useInviteDialog() {
  return {
    open: (defaults: InviteDefaults = {}) =>
      void modal.open(<InviteForm defaults={defaults} />, {
        size: "lg",
        className: DESIGN_DIALOG_CLASS,
      }),
  };
}
