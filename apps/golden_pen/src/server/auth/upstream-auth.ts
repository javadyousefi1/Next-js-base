import "server-only";
import { ApiError } from "@repo/http";

import {
  AUTH_ENDPOINTS,
  ignoredResponse,
  loginResponse,
  meResponse,
  tokensResponse,
  toLogoutBody,
  toOtpSendBody,
  toPasswordLoginBody,
  toRefreshBody,
  toRegisterBody,
  toVerifyOtpBody,
} from "@/features/auth/auth.backend";
import type {
  OtpSendInput,
  OtpVerifyInput,
  PasswordLoginInput,
  RegisterInput,
  SessionTokens,
} from "@/features/auth/schemas/auth.schema";
import { upstream, upstreamFor } from "@/server/http/upstream";

/** The user behind fresh tokens (`GET /users/me`): a sign-in answers with `{ user, tokens }`. */
async function withUser(tokens: SessionTokens) {
  const user = await upstreamFor(tokens.accessToken).get(AUTH_ENDPOINTS.me, {
    schema: meResponse,
  });
  return { user, tokens };
}

/** Token-issuing upstream endpoints (only reachable through /api/auth/*, which sets the cookies). */
export async function upstreamPasswordLogin(input: PasswordLoginInput) {
  const { tokens } = await upstream.post(AUTH_ENDPOINTS.login, toPasswordLoginBody(input), {
    schema: loginResponse,
  });
  if (!tokens) {
    throw new ApiError("Login returned no tokens", { status: 502, code: "INVALID_RESPONSE" });
  }
  return withUser(tokens);
}

/** `POST /auth/request-otp` → 204: the backend sends an SMS code. */
export function upstreamOtpSend(input: OtpSendInput) {
  return upstream.post(AUTH_ENDPOINTS.requestOtp, toOtpSendBody(input), {
    schema: ignoredResponse,
  });
}

/** `PUT /auth/resend-otp` → 204: the backend sends the code again. */
export function upstreamOtpResend(input: OtpSendInput) {
  return upstream.put(AUTH_ENDPOINTS.resendOtp, toOtpSendBody(input), {
    schema: ignoredResponse,
  });
}

export async function upstreamOtpVerify(input: OtpVerifyInput) {
  const tokens = await upstream.post(AUTH_ENDPOINTS.verifyOtp, toVerifyOtpBody(input), {
    schema: tokensResponse,
  });
  return withUser(tokens);
}

/** Registration answers with tokens: the new user is signed in right away. */
export async function upstreamRegister(input: RegisterInput) {
  const tokens = await upstream.post(AUTH_ENDPOINTS.register, toRegisterBody(input), {
    schema: tokensResponse,
  });
  return withUser(tokens);
}

/** Rotates the tokens: the old refresh token is spent by this call. */
export function upstreamRefresh(refreshToken: string) {
  return upstream.post(AUTH_ENDPOINTS.refresh, toRefreshBody(refreshToken), {
    schema: tokensResponse,
  });
}

/** Revokes the refresh token upstream. Best effort: the caller ignores failures. */
export function upstreamLogout(refreshToken: string) {
  return upstream.post(AUTH_ENDPOINTS.logout, toLogoutBody(refreshToken), {
    schema: ignoredResponse,
  });
}
