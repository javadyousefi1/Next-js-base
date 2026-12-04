import type { InviteStatus } from "./schemas/invite.schema";

const DAY_MS = 86_400_000;

type StatusFields = {
  usedAt?: string | null;
  revokedAt?: string | null;
  isValid: boolean;
  expiresAt: string;
  isDeleted: boolean;
};

/**
 * The status a row shows, from the fields the API returns (it has no single status field):
 * deleted wins, then used, then revoked, then expired (`!isValid` or past `expiresAt`), else active.
 */
export function inviteStatusOf(link: StatusFields, now = Date.now()): InviteStatus {
  if (link.isDeleted) return "deleted";
  if (link.usedAt) return "used";
  if (link.revokedAt) return "revoked";
  if (!link.isValid || new Date(link.expiresAt).getTime() <= now) return "expired";
  return "active";
}

/** Whole days left until `expiresAt` (rounded up, never negative; 0 when it is invalid). */
export function daysLeft(expiresAt: string, now = Date.now()): number {
  const left = new Date(expiresAt).getTime() - now;
  return Number.isNaN(left) ? 0 : Math.max(0, Math.ceil(left / DAY_MS));
}
