import type { InviteStatus } from "./schemas/invite.schema";

/** The dot in front of a status label (Tailwind palette: the theme has no green / blue / amber tokens). */
export const INVITE_STATUS_DOTS: Record<InviteStatus, string> = {
  active: "bg-emerald-400",
  used: "bg-blue-400",
  expired: "bg-neutral-500",
  revoked: "bg-destructive",
  deleted: "bg-orange-400",
};
