import "server-only";
import { ApiError, toApiError } from "@repo/http";
import type { NextRequest } from "next/server";

import type { SessionTokens } from "@/features/auth/schemas/auth.schema";
import { createDedupe } from "@/lib/dedupe-by-key";

import { readRefreshToken, responseCookieJar, setAuthCookies } from "./cookies";
import { upstreamRefresh } from "./upstream-auth";

/** How long a finished refresh is shared with late requests that still carry the old cookie. */
const SHARE_MS = 10_000;

/** Refresh tokens rotate: parallel requests with the same one must share ONE upstream call. */
const dedupedRefresh = createDedupe<SessionTokens>(SHARE_MS);

/** Upstream said the refresh token is no good (not a network/5xx failure or 429 throttling): the session is over. */
function isRejected(error: unknown): boolean {
  const status = toApiError(error).status;
  return status !== null && status >= 400 && status < 500 && status !== 429;
}

/**
 * Exchanges the refresh cookie for new tokens, stores both cookies on the response and returns
 * the new access token. No refresh cookie or a rejected one → 401 (`bffError` clears the cookies).
 */
export async function refreshTokens(request: NextRequest): Promise<string> {
  const refreshToken = readRefreshToken(request);
  if (!refreshToken) throw new ApiError("Not authenticated", { status: 401, code: "UNAUTHORIZED" });

  try {
    const tokens = await dedupedRefresh(refreshToken, () => upstreamRefresh(refreshToken));
    setAuthCookies(await responseCookieJar(), tokens);
    return tokens.accessToken;
  } catch (error) {
    if (!isRejected(error)) throw error;
    throw new ApiError("Session expired", { status: 401, code: "UNAUTHORIZED" });
  }
}
