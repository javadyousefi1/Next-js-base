import { z } from "zod";

import { envelope } from "@/lib/backend-envelope";

import type { OtpSendInput, OtpVerifyInput, SessionToken } from "./schemas/auth.schema";

/**
 * The ONLY file that knows the backend's auth API: phone + 4-digit OTP, answered with ONE JWT
 * (no refresh token, no logout endpoint). A new backend → change this file, nothing else. It is
 * imported by the browser too (`meResponse`): no env and no secrets here.
 */

/** Relative to `API_BASE_URL` (server) or `/api/proxy` (browser). Token calls are server-only. */
export const AUTH_ENDPOINTS = {
  getOtp: "/api/getOtp",
  verifyOtp: "/api/verifyOtp",
  resendOtp: "/api/resendOtp",
  me: "/user/me",
} as const;

export function toOtpSendBody(input: OtpSendInput) {
  return { phone: input.phone };
}

export function toVerifyOtpBody(input: OtpVerifyInput) {
  return { phone: input.phone, otp: input.otp };
}

export function toResendOtpBody(input: OtpSendInput) {
  return { phone: input.phone };
}

/** How the backend authenticates a request with an access token. */
export function authorizationHeader(accessToken: string) {
  return { Authorization: `Bearer ${accessToken}` };
}

/** Seconds until the JWT's `exp` claim (`undefined` when it is not a decodable JWT or has none). */
function secondsUntilExpiry(token: string): number | undefined {
  try {
    const payload = token.split(".")[1];
    if (!payload) return undefined;
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const claims: unknown = JSON.parse(atob(base64));
    const exp = z.object({ exp: z.number() }).safeParse(claims);
    if (!exp.success) return undefined;
    return Math.max(Math.floor(exp.data.exp - Date.now() / 1000), 0);
  } catch {
    return undefined;
  }
}

/** `verifyOtp` response `{ accessToken, isNew }` → the app's `SessionToken`. */
export const tokenResponse = envelope(
  z.object({ accessToken: z.string().min(1), isNew: z.boolean() }),
).transform(({ accessToken }): SessionToken => ({
  accessToken,
  expiresInSeconds: secondsUntilExpiry(accessToken),
}));

/**
 * `GET /user/me`, as the backend sends it (any role). Whether this signs the browser in — only
 * `role === "admin"` may use this panel — is decided in `upstream-auth.ts`, not here.
 */
export const meResponse = envelope(
  z.object({
    id: z.string(),
    phone: z.string(),
    role: z.string(),
    isVerified: z.boolean(),
  }),
);

/** Responses we don't read: the SMS-sending calls (a body may be empty or anything). */
export const ignoredResponse = z.unknown();
