/**
 * The invite links table's columns, in display order (`ClientInvites.columns.*` messages). Used by
 * the page's server placeholder; keep it in the same order as `components/invites-columns.tsx`.
 */
export const CLIENT_INVITES_COLUMN_KEYS = [
  "link",
  "invitee",
  "note",
  "createdAt",
  "validity",
  "status",
  "usedBy",
  "actions",
] as const;
