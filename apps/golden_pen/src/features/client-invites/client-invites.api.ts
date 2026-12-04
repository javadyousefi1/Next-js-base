import { z } from "zod";

import { ignoredResponse } from "@/features/auth/auth.backend";
import { useApiMutation, useApiQuery } from "@/lib/query/api-hooks";

import type { InviteAction } from "./invite-actions";
import { inviteStatusOf } from "./invite-status";
import type {
  CreatedInvite,
  InviteFormValues,
  InviteLinksList,
  InviteListParams,
  InviteStatusFilter,
  InviteSummary,
} from "./schemas/invite.schema";

/**
 * The ONLY file that knows the lawyer's invite-link API (`/user-invite-links*`; new API, no
 * prefix, 1-based `pageIndex`): endpoints, mapping, response schemas, keys, queries and
 * mutations. The lawyer is the bearer: `lawyerId` is never sent. A new backend → change this
 * file (+ the MSW mock), nothing else.
 */

/** Relative to `API_BASE_URL` on the server, or to `/api/proxy` in the browser (BFF). */
export const INVITES_ENDPOINT = "/user-invite-links";
export const INVITES_SUMMARY_ENDPOINT = "/user-invite-links/summary";
export const inviteManageEndpoint = (id: string) => `/user-invite-links/${id}/manage`;

/** `status` query values: 1 Active, 2 Used, 3 Expired, 4 Revoked, 5 Expired or revoked and not used. */
const STATUS_FILTER: Record<InviteStatusFilter, number> = {
  active: 1,
  used: 2,
  closed: 5,
};

/** `rqType` of `PUT /user-invite-links/{id}/manage`. */
export const INVITE_MANAGE: Record<InviteAction, number> = {
  cancel: 1,
  undoCancel: 2,
  renew: 3,
  delete: 4,
  restore: 5,
};

/** Maps the table params to the backend query string (`pageIndex` is 1-based). */
export function toBackendListQuery(params: InviteListParams) {
  return {
    pageIndex: params.page,
    pageSize: params.pageSize,
    SearchKey: params.q || undefined,
    status: params.status ? STATUS_FILTER[params.status] : undefined,
    includeDeleted: params.deleted === "included" ? true : undefined,
  };
}

/** The create body: empty fields are left out (all empty = a generic link). */
export function toBackendCreateBody(values: InviteFormValues) {
  return {
    firstName: values.firstName || undefined,
    lastName: values.lastName || undefined,
    phoneNumber: values.phoneNumber || undefined,
    expiresInDays: values.expiresInDays ?? undefined,
    note: values.note || undefined,
  };
}

const backendInviteSchema = z.object({
  id: z.string(),
  inviteUrl: z.string(),
  firstName: z.string().nullish(),
  lastName: z.string().nullish(),
  phoneNumber: z.string().nullish(),
  expiresAt: z.string(),
  usedAt: z.string().nullish(),
  isValid: z.boolean(),
  createdAt: z.string().nullish(),
  note: z.string().nullish(),
  revokedAt: z.string().nullish(),
  usedBy: z.object({ name: z.string().nullish() }).nullish(),
  isDeleted: z.boolean(),
});

/** Backend `{ items, totalCount }` → the app's `InviteLinksList` (the status is derived here). */
export const inviteLinksListResponse = z
  .object({
    items: z.array(backendInviteSchema).nullable(),
    totalCount: z.coerce.number().int().nonnegative(),
  })
  .transform(({ items, totalCount }): InviteLinksList => ({
    items: (items ?? []).map((link) => ({
      id: link.id,
      inviteUrl: link.inviteUrl,
      firstName: link.firstName ?? "",
      lastName: link.lastName ?? "",
      phoneNumber: link.phoneNumber ?? "",
      note: link.note || null,
      status: inviteStatusOf(link),
      expiresAt: link.expiresAt,
      createdAt: link.createdAt ?? null,
      usedAt: link.usedAt ?? null,
      revokedAt: link.revokedAt ?? null,
      usedByName: link.usedBy?.name ?? null,
    })),
    total: totalCount,
  }));

export const inviteSummaryResponse = z
  .object({
    total: z.coerce.number().int(),
    active: z.coerce.number().int(),
    used: z.coerce.number().int(),
    expired: z.coerce.number().int(),
    revoked: z.coerce.number().int(),
    expiredAndRevoked: z.coerce.number().int(),
  })
  .transform((summary): InviteSummary => summary);

/** Create response → the app's `CreatedInvite`. */
export const createdInviteResponse = z
  .object({ id: z.string(), inviteUrl: z.string(), expiresAt: z.string() })
  .transform((invite): CreatedInvite => invite);

/** Hierarchical: invalidating `all` refreshes every client-invites query (lists and summary). */
export const clientInvitesKeys = {
  all: ["client-invites"] as const,
  list: (params: InviteListParams) => ["client-invites", "list", params] as const,
  summary: () => ["client-invites", "summary"] as const,
};

/** One table page; the previous page stays visible while the next one loads. */
export const useInviteLinksListQuery = (params: InviteListParams) =>
  useApiQuery({
    key: clientInvitesKeys.list(params),
    url: INVITES_ENDPOINT,
    params: toBackendListQuery(params),
    schema: inviteLinksListResponse,
    keepPrevious: true,
    staleTime: 30_000,
  });

/** The counts of the footer and the sidebar badge. */
export const useInviteSummaryQuery = ({ enabled = true }: { enabled?: boolean } = {}) =>
  useApiQuery({
    key: clientInvitesKeys.summary(),
    url: INVITES_SUMMARY_ENDPOINT,
    schema: inviteSummaryResponse,
    staleTime: 30_000,
    enabled,
  });

/** `POST /user-invite-links`: the form renders the error (`silent`). */
export const useCreateInviteMutation = () =>
  useApiMutation({
    method: "POST",
    url: INVITES_ENDPOINT,
    body: (values: InviteFormValues) => toBackendCreateBody(values),
    schema: createdInviteResponse,
    invalidates: [clientInvitesKeys.all],
    silent: true,
  });

/** `PUT /user-invite-links/{id}/manage` (204): cancel, undo cancel, renew, delete, restore. */
export const useManageInviteMutation = () =>
  useApiMutation({
    method: "PUT",
    url: ({ id }: { id: string; action: InviteAction }) => inviteManageEndpoint(id),
    body: ({ action }) => ({ rqType: INVITE_MANAGE[action] }),
    schema: ignoredResponse,
    invalidates: [clientInvitesKeys.all],
    silent: true,
  });
