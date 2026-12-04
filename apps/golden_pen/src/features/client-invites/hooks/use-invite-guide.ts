"use client";

import { useLocalStorage } from "@repo/hooks/use-local-storage";
import { z } from "zod";

import { useInviteDialog } from "./use-invite-dialog";

const GUIDE_DISMISSED_KEY = "client-invites:guide-dismissed";

/** The «دعوت موکل در سه قدم» card: its × is remembered in localStorage; «ساخت لینک» opens the create dialog. */
export function useInviteGuide() {
  const [dismissed, setDismissed] = useLocalStorage(GUIDE_DISMISSED_KEY, z.boolean(), false);
  const dialog = useInviteDialog();

  return {
    isVisible: !dismissed,
    dismiss: () => setDismissed(true),
    createLink: () => dialog.open(),
  };
}
