import { PAGE_SIZES } from "@repo/table/search-params";
import { z } from "zod";

import { toLatinDigits } from "@/features/auth/schemas/auth.schema";

/** Client types as URL / form strings: 1 individual (حقیقی), 2 legal entity (حقوقی). */
export const CLIENT_TYPES = ["1", "2"] as const;
export const clientTypeSchema = z.enum(CLIENT_TYPES);

/** "Registered in the last N days" presets of the Filters drawer, as URL strings. */
export const CLIENT_PERIODS = ["7", "30", "90"] as const;
export const clientPeriodSchema = z.enum(CLIENT_PERIODS);

/** The removed-clients view (`isClientDeleted=true`); no value = the active clients. */
export const CLIENT_VIEWS = ["removed"] as const;
export const clientViewSchema = z.enum(CLIENT_VIEWS);

/** A client as the table uses it; the backend shape lives in `clients.api.ts`. */
export type Client = {
  id: string;
  displayName: string;
  fullName: string;
  phoneNumber: string;
  email: string | null;
  type: 1 | 2;
  /** The national id (individual) or the company id (legal entity). */
  nationalId: string | null;
  address: string | null;
  referralSource: string | null;
  intakeSubject: string | null;
  /** ISO date-time. */
  createdAt: string | null;
  isClientDeleted: boolean;
};

/** A page of clients as the app uses it. */
export type ClientsList = { items: Client[]; total: number };

/** Input contract of the list and summary queries; every field `.catch()`es (hand-edited URLs). */
export const clientsListParamsSchema = z.object({
  page: z.number().int().min(1).catch(1),
  pageSize: z.number().int().min(1).max(100).catch(PAGE_SIZES[0]),
  q: z.string().trim().catch(""),
  type: clientTypeSchema.nullable().catch(null),
  period: clientPeriodSchema.nullable().catch(null),
  view: clientViewSchema.nullable().catch(null),
});
export type ClientsListParams = z.output<typeof clientsListParamsSchema>;

/** The filters of the summary cards: the list's search, period and view (not the type: the cards show both). */
export type ClientsSummaryParams = Pick<ClientsListParams, "q" | "period" | "view">;

/** `GET /users/summary`. */
export type ClientsSummary = {
  total: number;
  new30Days: number;
  individual: number;
  legalEntity: number;
};

/** One client with the identity, for the sheet (`GET /users/me?userId=…&includeIdentity=true`). */
export type ClientDetail = Client & {
  avatarUrl: string | null;
  /** Identity status (0–5); `null` when the client has no identity. */
  identityStatus: number | null;
  lawyerAssignedAt: string | null;
};

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: "tooLong" })
    .transform((value) => (value === "" ? null : value));

const digits = (value: string) => toLatinDigits(value.trim());

/** A client's phone: 11 digits starting with 0 — a mobile or a landline (the office's clients have both). */
const clientPhoneSchema = z
  .string()
  .transform(digits)
  .pipe(z.string().regex(/^0\d{10}$/, { error: "phoneInvalid" }));

/**
 * The create / edit form, as typed. Messages are keys of `Clients.validation`. The id is 10 digits
 * for an individual and 11 for a legal entity (the same field, the backend only needs a string).
 */
export const clientFormSchema = z
  .object({
    type: clientTypeSchema,
    displayName: z.string().trim().min(2, { error: "nameRequired" }),
    nationalId: z.string().transform(digits),
    phoneNumber: clientPhoneSchema,
    email: z
      .string()
      .trim()
      .refine((value) => value === "" || z.email().safeParse(value).success, {
        error: "emailInvalid",
      })
      .transform((value) => (value === "" ? null : value)),
    address: optionalText(1000),
    referralSource: optionalText(200),
    intakeSubject: optionalText(1000),
  })
  .superRefine((form, context) => {
    const pattern = form.type === "1" ? /^\d{10}$/ : /^\d{11}$/;
    if (!pattern.test(form.nationalId)) {
      context.addIssue({
        code: "custom",
        path: ["nationalId"],
        message: form.type === "1" ? "nationalIdInvalid" : "companyIdInvalid",
      });
    }
  });
export type ClientFormInput = z.input<typeof clientFormSchema>;
export type ClientFormValues = z.output<typeof clientFormSchema>;
