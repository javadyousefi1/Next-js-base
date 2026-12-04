import { PAGE_SIZES } from "@repo/table/search-params";
import { z } from "zod";

import { phoneNumberSchema, toLatinDigits } from "@/features/auth/schemas/auth.schema";

/**
 * The status filter of the drawer (`?status=active`); no value = every status. `closed` = expired
 * or revoked and not used (API status 5).
 */
export const INVITE_STATUS_FILTERS = ["active", "used", "closed"] as const;
export const inviteStatusFilterSchema = z.enum(INVITE_STATUS_FILTERS);
export type InviteStatusFilter = z.infer<typeof inviteStatusFilterSchema>;

/** The drawer's second filter: also list the deleted links (`includeDeleted=true`). */
export const INVITE_DELETED_FILTERS = ["included"] as const;

/** What a row shows: deleted wins, then used, revoked, expired, else active (see `inviteStatusOf`). */
export const INVITE_STATUSES = ["active", "used", "expired", "revoked", "deleted"] as const;
export type InviteStatus = (typeof INVITE_STATUSES)[number];

/** An invite link as the table uses it; the backend shape lives in `client-invites.api.ts`. */
export type InviteLink = {
  id: string;
  inviteUrl: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  note: string | null;
  status: InviteStatus;
  /** ISO date-times. */
  expiresAt: string;
  createdAt: string | null;
  usedAt: string | null;
  revokedAt: string | null;
  /** Name of the client who registered through the link. */
  usedByName: string | null;
};

/** A page of invite links as the app uses it. */
export type InviteLinksList = { items: InviteLink[]; total: number };

/** `GET /user-invite-links/summary`. */
export type InviteSummary = {
  total: number;
  active: number;
  used: number;
  expired: number;
  revoked: number;
  expiredAndRevoked: number;
};

/** Input contract of the list query: the table URL state (every field `.catch()`es). */
export const inviteListParamsSchema = z.object({
  page: z.number().int().min(1).catch(1),
  pageSize: z.number().int().min(1).max(100).catch(PAGE_SIZES[0]),
  q: z.string().trim().catch(""),
  status: inviteStatusFilterSchema.nullable().catch(null),
  deleted: z.enum(INVITE_DELETED_FILTERS).nullable().catch(null),
});
export type InviteListParams = z.output<typeof inviteListParamsSchema>;

/** Limits of the create form. */
export const EXPIRES_MIN = 1;
export const EXPIRES_MAX = 90;
export const EXPIRES_DEFAULT = 7;
/** The validity choices of the create dialog, in days. */
export const INVITE_DURATIONS = [1, 3, 7, 30] as const;
export const NOTE_MAX = 2000;

const phoneOrEmpty = z
  .string()
  .transform((value) => toLatinDigits(value.trim()))
  .pipe(z.union([z.literal(""), phoneNumberSchema]));

/**
 * The create form, as typed. Every field is optional (all empty = a generic link), but a phone
 * needs a first name. Messages are keys of `ClientInvites.validation`.
 */
export const inviteFormSchema = z
  .object({
    firstName: z.string().trim(),
    lastName: z.string().trim(),
    phoneNumber: phoneOrEmpty,
    expiresInDays: z
      .string()
      .transform((value) => toLatinDigits(value.trim()))
      .refine(
        (value) =>
          value === "" ||
          (/^\d{1,3}$/.test(value) && Number(value) >= EXPIRES_MIN && Number(value) <= EXPIRES_MAX),
        { error: "expiresInvalid" },
      )
      .transform((value) => (value === "" ? null : Number(value))),
    note: z.string().trim().max(NOTE_MAX, { error: "noteTooLong" }),
  })
  .superRefine((form, context) => {
    if (form.phoneNumber !== "" && form.firstName === "") {
      context.addIssue({ code: "custom", path: ["firstName"], message: "firstNameRequired" });
    }
    // A named link must carry the phone; a generic link has no name at all.
    if (form.phoneNumber === "" && (form.firstName !== "" || form.lastName !== "")) {
      context.addIssue({ code: "custom", path: ["phoneNumber"], message: "phoneRequired" });
    }
  });
export type InviteFormInput = z.input<typeof inviteFormSchema>;
export type InviteFormValues = z.output<typeof inviteFormSchema>;

/** The link that was just created. */
export type CreatedInvite = { id: string; inviteUrl: string; expiresAt: string };
