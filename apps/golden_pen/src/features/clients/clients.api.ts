import type { ApiError } from "@repo/http";
import { z } from "zod";

import { ignoredResponse } from "@/features/auth/auth.backend";
import { useApiMutation, useApiQuery } from "@/lib/query/api-hooks";

import type {
  ClientDetail,
  ClientFormValues,
  ClientsList,
  ClientsListParams,
  ClientsSummary,
  ClientsSummaryParams,
} from "./schemas/client.schema";

/**
 * The ONLY file that knows the lawyer's clients API (`GET|POST|PUT /users`, `GET /users/summary`,
 * `GET /users/me?userId=`, `PUT /users/{id}/manage`; new API, no prefix, 1-based `pageIndex`):
 * endpoints, mapping, response schemas, keys, queries and mutations. A new backend → change this
 * file (+ the MSW mock), nothing else.
 */

/** Relative to `API_BASE_URL` on the server, or to `/api/proxy` in the browser (BFF). */
export const CLIENTS_ENDPOINT = "/users";
export const CLIENTS_SUMMARY_ENDPOINT = "/users/summary";
export const CLIENT_DETAIL_ENDPOINT = "/users/me";
export const clientManageEndpoint = (userId: string) => `/users/${userId}/manage`;

/** `PUT /users` section type of a client profile, and `PUT /users/{id}/manage` request types. */
export const UPDATE_TYPE_PROFILE = 3;
export const MANAGE_CLIENT = { remove: 1, restore: 2 } as const;
export type ManageClientAction = keyof typeof MANAGE_CLIENT;

/** The error code of "this phone already has an account: send an invite link instead". */
export const INVITATION_REQUIRED_CODE = "Users.InvitationRequired";

const DAY_MS = 86_400_000;
const isoDay = (date: Date) => date.toISOString().slice(0, 10);

/** The filters the list and the summary share (the summary has no paging). */
function toBackendFilters(
  params: ClientsSummaryParams & { type?: ClientsListParams["type"] },
  now?: Date,
) {
  return {
    search: params.q || undefined,
    type: params.type ? Number(params.type) : undefined,
    fromDate:
      params.period === null
        ? undefined
        : isoDay(new Date((now ?? new Date()).getTime() - +params.period * DAY_MS)),
    isClientDeleted: params.view === "removed" ? true : undefined,
  };
}

/** Maps the table params to the backend query string (`pageIndex` is 1-based). */
export function toBackendListQuery(params: ClientsListParams, now?: Date) {
  return {
    ...toBackendFilters(params, now),
    pageIndex: params.page,
    pageSize: params.pageSize,
  };
}

/** The summary query: the list's filters without paging. */
export function toBackendSummaryQuery(params: ClientsSummaryParams, now?: Date) {
  return toBackendFilters(params, now);
}

/** `GET /users/me?userId=…&includeIdentity=true`. */
export const toDetailQuery = (userId: string) => ({ userId, includeIdentity: true });

/** The `ClientProfile` body of `POST /users` and `PUT /users` (`type: 3`). */
export function toBackendProfile(values: ClientFormValues) {
  return {
    type: Number(values.type),
    displayName: values.displayName,
    nationalId: values.nationalId,
    phoneNumber: values.phoneNumber,
    email: values.email,
    address: values.address,
    referralSource: values.referralSource,
    intakeSubject: values.intakeSubject,
  };
}

// The OpenAPI document allows numbers as strings too (`integer|string`).
const userTypeSchema = z.coerce.number().pipe(z.union([z.literal(1), z.literal(2)]));

const backendClientSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  phoneNumber: z.string(),
  email: z.string().nullish(),
  createdAt: z.string().nullish(),
  type: userTypeSchema,
  displayName: z.string(),
  nationalId: z.string().nullish(),
  companyNationalId: z.string().nullish(),
  address: z.string().nullish(),
  referralSource: z.string().nullish(),
  intakeSubject: z.string().nullish(),
  isClientDeleted: z.boolean(),
});

function toClient(client: z.output<typeof backendClientSchema>) {
  return {
    id: client.id,
    displayName: client.displayName || client.fullName,
    fullName: client.fullName,
    phoneNumber: client.phoneNumber,
    email: client.email ?? null,
    type: client.type,
    nationalId:
      (client.type === 2 ? (client.companyNationalId ?? client.nationalId) : client.nationalId) ??
      null,
    address: client.address ?? null,
    referralSource: client.referralSource ?? null,
    intakeSubject: client.intakeSubject ?? null,
    createdAt: client.createdAt ?? null,
    isClientDeleted: client.isClientDeleted,
  };
}

/** Backend `{ items, totalCount }` → the app's `ClientsList`. */
export const clientsListResponse = z
  .object({
    items: z.array(backendClientSchema).nullable(),
    totalCount: z.coerce.number().int().nonnegative(),
  })
  .transform(({ items, totalCount }): ClientsList => ({
    items: (items ?? []).map(toClient),
    total: totalCount,
  }));

export const clientsSummaryResponse = z
  .object({
    total: z.coerce.number().int(),
    new30Days: z.coerce.number().int(),
    individual: z.coerce.number().int(),
    legalEntity: z.coerce.number().int(),
  })
  .transform((summary): ClientsSummary => summary);

/** `GET /users/me` of a client: `info` + the client fields + the identity status. */
export const clientDetailResponse = z
  .object({
    info: z.object({
      id: z.string(),
      fullName: z.string(),
      phoneNumber: z.string(),
      email: z.string().nullish(),
      avatarUrl: z.string().nullish(),
    }),
    identity: z.looseObject({ statusType: z.coerce.number().int() }).nullish(),
    type: userTypeSchema,
    displayName: z.string(),
    nationalId: z.string().nullish(),
    companyNationalId: z.string().nullish(),
    address: z.string().nullish(),
    referralSource: z.string().nullish(),
    intakeSubject: z.string().nullish(),
    lawyerAssignedAt: z.string().nullish(),
    isClientDeleted: z.boolean(),
  })
  .transform((me): ClientDetail => ({
    ...toClient({
      ...me,
      id: me.info.id,
      fullName: me.info.fullName,
      phoneNumber: me.info.phoneNumber,
      email: me.info.email,
      createdAt: me.lawyerAssignedAt,
    }),
    avatarUrl: me.info.avatarUrl ?? null,
    identityStatus: me.identity?.statusType ?? null,
    lawyerAssignedAt: me.lawyerAssignedAt ?? null,
  }));

/** `POST /users` answers the new user id as a JSON string. */
export const createdClientResponse = z.string();

/** Does this failed request mean "the phone already has an account: use an invite link"? */
export function isInvitationRequired(error: Pick<ApiError, "details"> | null): boolean {
  const details = error?.details;
  const errors =
    details && typeof details === "object" && "errors" in details ? details.errors : undefined;
  return (
    Array.isArray(errors) &&
    (errors as unknown[]).some(
      (entry) =>
        entry !== null &&
        typeof entry === "object" &&
        "code" in entry &&
        entry.code === INVITATION_REQUIRED_CODE,
    )
  );
}

/** Hierarchical: invalidating `all` refreshes every clients query (list, summary, detail). */
export const clientsKeys = {
  all: ["clients"] as const,
  list: (params: ClientsListParams) => ["clients", "list", params] as const,
  summary: (params: ClientsSummaryParams) => ["clients", "summary", params] as const,
  detail: (userId: string) => ["clients", "detail", userId] as const,
};

/** One table page; the previous page stays visible while the next one loads. */
export const useClientsListQuery = (params: ClientsListParams) =>
  useApiQuery({
    key: clientsKeys.list(params),
    url: CLIENTS_ENDPOINT,
    params: toBackendListQuery(params),
    schema: clientsListResponse,
    keepPrevious: true,
    staleTime: 30_000,
  });

/** The summary cards (the list's filters, without paging). */
export const useClientsSummaryQuery = (
  params: ClientsSummaryParams,
  { enabled = true }: { enabled?: boolean } = {},
) =>
  useApiQuery({
    key: clientsKeys.summary(params),
    url: CLIENTS_SUMMARY_ENDPOINT,
    params: toBackendSummaryQuery(params),
    schema: clientsSummaryResponse,
    keepPrevious: true,
    staleTime: 30_000,
    enabled,
  });

/** One client with the identity, for the sheet; fresh on every open. */
export const useClientDetailQuery = (userId: string | null) =>
  useApiQuery({
    key: clientsKeys.detail(userId ?? ""),
    url: CLIENT_DETAIL_ENDPOINT,
    params: toDetailQuery(userId ?? ""),
    schema: clientDetailResponse,
    enabled: userId !== null,
    staleTime: 0,
  });

/** `POST /users`: the form renders the error (`silent`), e.g. the invitation-required one. */
export const useCreateClientMutation = () =>
  useApiMutation({
    method: "POST",
    url: CLIENTS_ENDPOINT,
    body: (values: ClientFormValues) => toBackendProfile(values),
    schema: createdClientResponse,
    invalidates: [clientsKeys.all],
    silent: true,
  });

/** `PUT /users` with `type: 3`: a lawyer edits a client's profile (204). */
export const useUpdateClientMutation = () =>
  useApiMutation({
    method: "PUT",
    url: CLIENTS_ENDPOINT,
    body: ({ userId, values }: { userId: string; values: ClientFormValues }) => ({
      type: UPDATE_TYPE_PROFILE,
      userId,
      profile: toBackendProfile(values),
    }),
    schema: ignoredResponse,
    invalidates: [clientsKeys.all],
    silent: true,
  });

/** `PUT /users/{id}/manage`: remove the client from the lawyer or restore them (204). */
export const useManageClientMutation = () =>
  useApiMutation({
    method: "PUT",
    url: ({ userId }: { userId: string; action: ManageClientAction }) =>
      clientManageEndpoint(userId),
    body: ({ action }) => ({ rqType: MANAGE_CLIENT[action] }),
    schema: ignoredResponse,
    invalidates: [clientsKeys.all],
    silent: true,
  });
