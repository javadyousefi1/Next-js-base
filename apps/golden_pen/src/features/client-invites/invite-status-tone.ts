import type { InviteStatus } from "./schemas/invite.schema";

/** Badge colours per invite status, light and dark (the same tones as the identity statuses). */
export const INVITE_STATUS_TONES: Record<InviteStatus, string> = {
  active: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  used: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  expired: "bg-muted text-muted-foreground",
  revoked: "bg-destructive/10 text-destructive dark:bg-destructive/20",
  deleted: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
};
