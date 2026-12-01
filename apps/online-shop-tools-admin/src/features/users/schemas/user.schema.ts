import { PAGE_SIZES } from "@repo/table/search-params";
import { z } from "zod";

export const USER_ROLES = ["admin", "user"] as const;
export const userRoleSchema = z.enum(USER_ROLES);

export const VERIFICATIONS = ["verified", "unverified"] as const;
export const verificationSchema = z.enum(VERIFICATIONS);

/** A user as the app uses it; the backend shape lives in `users.api.ts`. */
export type User = {
  id: string;
  /** `firstName lastName`, trimmed; "" when the backend has neither. */
  name: string;
  phone: string;
  role: (typeof USER_ROLES)[number];
  isVerified: boolean;
  /** ISO date-times, `null` when not yet reached. */
  verifiedAt: string | null;
  createdAt: string;
};

/**
 * Input contract of the users list query. It mirrors the table URL state, so every field
 * `.catch()`es to its default: a hand-edited URL (`?page=-3&role=hack`) is sanitized instead
 * of failing the query. The API has no sorting, so `sortBy`/`order` are not part of it.
 */
export const usersListParamsSchema = z.object({
  page: z.number().int().min(1).catch(1),
  pageSize: z.number().int().min(1).max(100).catch(PAGE_SIZES[0]),
  q: z.string().trim().catch(""),
  role: userRoleSchema.nullable().catch(null),
  verification: verificationSchema.nullable().catch(null),
});
export type UsersListParams = z.output<typeof usersListParamsSchema>;

/** A page of users as the app uses it; the backend shape lives in `users.api.ts`. */
export type UsersList = { items: User[]; total: number };
