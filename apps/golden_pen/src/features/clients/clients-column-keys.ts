/**
 * The clients table's columns, in display order (`Clients.columns.*` messages). Used by the page's
 * server placeholder; keep it in the same order as `components/clients-columns.tsx`.
 */
export const CLIENTS_COLUMN_KEYS = [
  "client",
  "nationalId",
  "phoneNumber",
  "type",
  "createdAt",
  "actions",
] as const;
