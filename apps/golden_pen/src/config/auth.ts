/**
 * Auth constants shared by `proxy.ts` (route guard) and the server modules.
 * Plain module on purpose: `proxy.ts` must not import `server-only` code.
 */
export const AUTH_COOKIES = {
  /** httpOnly; expires slightly before the access JWT. */
  accessToken: "access_token",
  /** httpOnly; lives as long as the refresh token (JWT `exp`, else `REFRESH_TOKEN_TTL_SECONDS`). */
  refreshToken: "refresh_token",
} as const;

/** Refresh cookie lifetime when the refresh token is not a decodable JWT (30 days). */
export const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 3600;

/** Seconds before "Resend code" is available again. */
export const OTP_RESEND_SECONDS = 60;
