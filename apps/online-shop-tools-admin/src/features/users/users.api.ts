import { z } from "zod";

import { envelope, paginatedResponse, toBackendPage } from "@/lib/backend-envelope";
import { useApiMutation, useApiQuery } from "@/lib/query/api-hooks";

import { userRoleSchema, type User, type UsersListParams } from "./schemas/user.schema";

/**
 * The ONLY file that knows the backend's users API (`GET /user`, `DELETE /user/:id`): endpoint,
 * query mapping, response schema, keys and queries. A new backend → change this file, nothing
 * else: views and hooks only see the domain types in `schemas/`.
 */
export const USERS_ENDPOINT = "/user";
export const USER_STATS_ENDPOINT = "/user/stats";

/** Maps the table params to the backend query string. */
export function toBackendListQuery(params: UsersListParams) {
  return {
    ...toBackendPage(params),
    search: params.q || undefined,
    role: params.role ?? undefined,
    verification: params.verification ?? undefined,
  };
}

const backendUserSchema = z
  .object({
    id: z.string(),
    firstName: z.string().nullable(),
    lastName: z.string().nullable(),
    phone: z.string(),
    role: userRoleSchema,
    isVerified: z.boolean(),
    verifiedAt: z.string().nullable(),
    createdAt: z.string(),
  })
  .transform((user): User => ({
    id: user.id,
    name: [user.firstName, user.lastName].filter(Boolean).join(" "),
    phone: user.phone,
    role: user.role,
    isVerified: user.isVerified,
    verifiedAt: user.verifiedAt,
    createdAt: user.createdAt,
  }));

export const usersListResponse = paginatedResponse(backendUserSchema);

export const userStatsResponse = envelope(
  z.object({
    total: z.number().int().nonnegative(),
    verified: z.number().int().nonnegative(),
    unverified: z.number().int().nonnegative(),
    unverifiedLast7Days: z.number().int().nonnegative(),
  }),
);

/** Hierarchical: invalidating `all` refreshes every users query. */
export const usersKeys = {
  all: ["users"] as const,
  list: (params: UsersListParams) => ["users", "list", params] as const,
  stats: () => ["users", "stats"] as const,
};

/** One table page; the previous page stays visible while the next one loads. */
export const useUsersListQuery = (params: UsersListParams) =>
  useApiQuery({
    key: usersKeys.list(params),
    url: USERS_ENDPOINT,
    params: toBackendListQuery(params),
    schema: usersListResponse,
    keepPrevious: true,
    staleTime: 30_000,
  });

export const useUserStatsQuery = () =>
  useApiQuery({
    key: usersKeys.stats(),
    url: USER_STATS_ENDPOINT,
    schema: userStatsResponse,
    staleTime: 30_000,
  });

/** Soft-deletes (deactivates) a user. There is no reactivate endpoint yet. */
export const useDeactivateUserMutation = () =>
  useApiMutation({
    method: "DELETE",
    url: (id: string) => `${USERS_ENDPOINT}/${id}`,
    schema: z.unknown(),
    invalidates: [usersKeys.all],
  });
