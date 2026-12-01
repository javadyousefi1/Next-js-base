import { z } from "zod";

/** Persian (۰-۹) and Arabic-Indic (٠-٩) digits → Latin, so a Persian keyboard works everywhere. */
export function toLatinDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
}

/**
 * Auth contracts, shared by the forms (react-hook-form), the mutations and the BFF routes.
 * Error messages are translation keys under `Auth.validation`.
 */
export const phoneSchema = z
  .string()
  .transform((value) => toLatinDigits(value.trim()))
  .pipe(z.string().regex(/^09\d{9}$/, { error: "phoneInvalid" }));

export const otpSendInputSchema = z.object({ phone: phoneSchema });
export type OtpSendInput = z.infer<typeof otpSendInputSchema>;

export const otpVerifyInputSchema = z.object({
  phone: phoneSchema,
  otp: z
    .string()
    .transform((value) => toLatinDigits(value.trim()))
    .pipe(z.string().regex(/^\d{4}$/, { error: "codeInvalid" })),
});
export type OtpVerifyInput = z.infer<typeof otpVerifyInputSchema>;

/** The user as exposed to the browser (never contains the token). Only `role: "admin"` signs in. */
export const sessionUserSchema = z.object({
  id: z.string(),
  phone: z.string(),
  role: z.literal("admin"),
  isVerified: z.boolean(),
});
export type SessionUser = z.infer<typeof sessionUserSchema>;

/** Response of our BFF `/api/auth/otp/verify`. */
export const sessionResponseSchema = z.object({ user: sessionUserSchema });
export type SessionResponse = z.infer<typeof sessionResponseSchema>;

/** Response of the BFF routes that only trigger something (SMS code, logout). */
export const okResponseSchema = z.object({ ok: z.literal(true) });

/** The backend session token (server only — never sent to the browser). */
export type SessionToken = { accessToken: string; expiresInSeconds?: number };
