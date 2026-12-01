import "server-only";
import { ApiError } from "@repo/http";

import {
  AUTH_ENDPOINTS,
  ignoredResponse,
  meResponse,
  toOtpSendBody,
  toResendOtpBody,
  toVerifyOtpBody,
  tokenResponse,
} from "@/features/auth/auth.backend";
import type {
  OtpSendInput,
  OtpVerifyInput,
  SessionToken,
  SessionUser,
} from "@/features/auth/schemas/auth.schema";
import { upstream, upstreamFor } from "@/server/http/upstream";

/**
 * The user behind a fresh token (`GET /user/me`). This panel is for admins only: a valid OTP
 * from a non-admin phone is rejected here (never signs in), not just blocked at the API layer.
 */
async function withAdminUser(token: SessionToken) {
  const user = await upstreamFor(token.accessToken).get(AUTH_ENDPOINTS.me, { schema: meResponse });
  if (user.role !== "admin") {
    throw new ApiError("این شماره دسترسی پنل مدیریت را ندارد", {
      status: 403,
      code: "FORBIDDEN",
    });
  }
  const sessionUser: SessionUser = {
    id: user.id,
    phone: user.phone,
    role: "admin",
    isVerified: user.isVerified,
  };
  return { user: sessionUser, token };
}

export function upstreamOtpSend(input: OtpSendInput) {
  return upstream.post(AUTH_ENDPOINTS.getOtp, toOtpSendBody(input), { schema: ignoredResponse });
}

export function upstreamOtpResend(input: OtpSendInput) {
  return upstream.post(AUTH_ENDPOINTS.resendOtp, toResendOtpBody(input), {
    schema: ignoredResponse,
  });
}

export async function upstreamOtpVerify(input: OtpVerifyInput) {
  const token = await upstream.post(AUTH_ENDPOINTS.verifyOtp, toVerifyOtpBody(input), {
    schema: tokenResponse,
  });
  return withAdminUser(token);
}
