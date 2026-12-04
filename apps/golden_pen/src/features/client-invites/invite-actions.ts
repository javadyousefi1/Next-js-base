import type { InviteStatus } from "./schemas/invite.schema";

const ACTIONS: Record<InviteStatus, InviteAction[]> = {
  active: ["cancel", "delete"],
  expired: ["renew", "cancel", "delete"],
  revoked: ["undoCancel", "renew", "delete"],
  used: ["delete"],
  deleted: ["restore"],
};

/** The `PUT /user-invite-links/{id}/manage` actions (`rqType` 1–5, see `INVITE_MANAGE`). */
export type InviteAction = "cancel" | "undoCancel" | "renew" | "delete" | "restore";

/**
 * The manage actions a row offers, from the API's rules: cancel needs an unused, not revoked link;
 * undo cancel a revoked one; renew an unused link that is revoked or expired; delete any link that
 * is not deleted; restore a deleted one. A used link can only be deleted; a deleted one only restored.
 */
export function inviteActionsFor(status: InviteStatus): InviteAction[] {
  return ACTIONS[status];
}
