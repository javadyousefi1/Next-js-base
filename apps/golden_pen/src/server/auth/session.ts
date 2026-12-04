import "server-only";
import { ApiError, toApiError } from "@repo/http";
import type { NextRequest } from "next/server";

import { readAccessToken, readRefreshToken } from "./cookies";
import { refreshTokens } from "./refresh";

/**
 * Runs an upstream call with the user's access token (read from the httpOnly cookie).
 * No access cookie → refresh first; an upstream 401 → refresh once and retry once. A failed
 * refresh ends the session (`bffError` clears both cookies on the final 401).
 */
export async function withSession<T>(
  request: NextRequest,
  call: (accessToken: string) => Promise<T>,
): Promise<T> {
  const cookieToken = readAccessToken(request);
  if (!cookieToken && !readRefreshToken(request)) {
    throw new ApiError("Not authenticated", { status: 401, code: "UNAUTHORIZED" });
  }

  const refreshedFirst = !cookieToken;
  const accessToken = cookieToken ?? (await refreshTokens(request));

  try {
    return await call(accessToken);
  } catch (error) {
    if (refreshedFirst || toApiError(error).status !== 401) throw error;
    return call(await refreshTokens(request));
  }
}
