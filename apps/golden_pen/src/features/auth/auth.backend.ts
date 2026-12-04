import { z } from "zod";

import type {
  OtpSendInput,
  OtpVerifyInput,
  PasswordLoginInput,
  RegisterInput,
  SessionTokens,
  SessionUser,
} from "./schemas/auth.schema";

/**
 * The ONLY file that knows the backend's auth API: phone number + password or SMS code (OTP),
 * answered with a token pair (`{ accessToken, refreshToken }`); refresh and logout endpoints. A
 * new backend → change this file (+ the MSW mock), nothing else. It is imported by the browser
 * too (`meResponse`): no env and no secrets here.
 */

/** Relative to `API_BASE_URL` (server) or `/api/proxy` (browser). Token calls are server-only. */
export const AUTH_ENDPOINTS = {
  login: "/auth/login",
  requestOtp: "/auth/request-otp",
  resendOtp: "/auth/resend-otp",
  register: "/auth/register",
  verifyOtp: "/auth/verify-otp",
  refresh: "/auth/refresh-token",
  logout: "/auth/logout",
  registerByInviteLink: "/auth/register-by-invite-link",
  me: "/users/me",
} as const;

/** Role given to a newly registered user: 2 = lawyer (this panel registers lawyers). */
export const REGISTER_ROLE_ID = 2;

/** Phone + password → the backend's login request body. */
export function toPasswordLoginBody(input: PasswordLoginInput) {
  return { phoneNumber: input.phoneNumber, password: input.password };
}

/** `POST /auth/request-otp` and `PUT /auth/resend-otp` body: the backend SMSes a code (204). */
export function toOtpSendBody(input: OtpSendInput) {
  return { phoneNumber: input.phoneNumber };
}

export function toVerifyOtpBody(input: OtpVerifyInput) {
  return { phoneNumber: input.phoneNumber, code: input.code };
}

/** Registration answers with tokens directly: the user is signed in, no SMS step. */
export function toRegisterBody(input: RegisterInput) {
  return {
    firstName: input.firstName,
    lastName: input.lastName,
    phone: input.phoneNumber,
    roleId: REGISTER_ROLE_ID,
    password: input.password,
  };
}

export function toRefreshBody(refreshToken: string) {
  return { refreshToken };
}

export function toLogoutBody(refreshToken: string) {
  return { refreshToken };
}

/** How the backend authenticates a request with an access token. */
export function authorizationHeader(accessToken: string) {
  return { Authorization: `Bearer ${accessToken}` };
}

/** Seconds until the JWT's `exp` claim (`undefined` when it is not a decodable JWT or has none). */
export function secondsUntilExpiry(token: string): number | undefined {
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

const backendTokens = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
});

/** `Tokens` → the app's `SessionTokens` (with the lifetimes read from the JWTs). */
export const tokensResponse = backendTokens.transform(
  ({ accessToken, refreshToken }): SessionTokens => ({
    accessToken,
    refreshToken,
    accessExpiresInSeconds: secondsUntilExpiry(accessToken),
    refreshExpiresInSeconds: secondsUntilExpiry(refreshToken),
  }),
);

/** Login response: `tokens` with a password, `null` + `requiresOtp` when an SMS code was sent. */
export const loginResponse = z.object({
  requiresOtp: z.boolean(),
  tokens: tokensResponse.nullable(),
});

const backendUser = z.object({
  info: z.object({
    id: z.string().nullish(),
    fullName: z.string().nullish(),
    firstName: z.string().nullish(),
    lastName: z.string().nullish(),
    phoneNumber: z.string(),
    roles: z.array(z.string()).nullish(),
    avatarUrl: z.string().nullish(),
  }),
});

/** `MeResponse` (`GET /users/me`) → the signed-in user. */
export const meResponse = backendUser.transform(({ info }): SessionUser => {
  const firstName = info.firstName ?? "";
  const lastName = info.lastName ?? "";
  return {
    id: info.id ?? info.phoneNumber,
    fullName: info.fullName || `${firstName} ${lastName}`.trim() || info.phoneNumber,
    firstName,
    lastName,
    phoneNumber: info.phoneNumber,
    roles: info.roles ?? [],
    avatarUrl: info.avatarUrl ?? null,
  };
});

/** Responses we don't read: SMS-sending and logout calls (a body may be empty, 204, or anything). */
export const ignoredResponse = z.unknown();
