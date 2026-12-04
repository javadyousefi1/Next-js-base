import type { NextRequest } from "next/server";

import { clearAuthCookies, readRefreshToken } from "@/server/auth/cookies";
import { upstreamLogout } from "@/server/auth/upstream-auth";
import { bffJson } from "@/server/bff/responses";

/** BFF logout: revokes the refresh token upstream (best effort, errors ignored), drops the cookies. */
export async function POST(request: NextRequest) {
  const refreshToken = readRefreshToken(request);
  if (refreshToken) await upstreamLogout(refreshToken).catch(() => undefined);

  const response = bffJson({ ok: true });
  clearAuthCookies(response.cookies);
  return response;
}
