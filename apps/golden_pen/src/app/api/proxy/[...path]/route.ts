import type { NextRequest } from "next/server";

import { authorizationHeader } from "@/features/auth/auth.backend";
import { withSession } from "@/server/auth/session";
import { bffError, bffJson } from "@/server/bff/responses";
import { upstream } from "@/server/http/upstream";

/**
 * BFF proxy: `/api/proxy/<path>` → `${API_BASE_URL}/<path>`.
 * Adds the access token from the httpOnly cookie and forwards the JSON response (an upstream
 * 401 triggers one refresh and retry, then ends the session). The browser never sees a token. (JSON APIs only — no file streaming.)
 */
/**
 * Token-issuing endpoints are only reachable through `/api/auth/*`, which stores the token in
 * an httpOnly cookie. Proxying them would hand raw tokens to browser JavaScript. Lowercased:
 * the comparison below is case-insensitive.
 */
const BLOCKED_PATHS = new Set<string>(
  [
    "/Authentication/Login",
    "/Authentication/Register",
    "/Authentication/VerifyOtp",
    "/Authentication/RegisterByInviteLink",
  ].map((path) => path.toLowerCase()),
);

/** Every `auth/*` and `backoffice/auth/*` path issues or rotates tokens (lowercased). */
const BLOCKED_PREFIXES = ["/auth/", "/backoffice/auth/"];

function isBlocked(path: string): boolean {
  const lower = path.toLowerCase();
  return (
    BLOCKED_PATHS.has(lower) ||
    BLOCKED_PREFIXES.some((prefix) => lower.startsWith(prefix) || `${lower}/` === prefix)
  );
}

async function forward(request: NextRequest, context: RouteContext<"/api/proxy/[...path]">) {
  const { path } = await context.params;
  if (path.some((segment) => segment === "." || segment === "..")) {
    return bffJson({ message: "Invalid path" }, { status: 400 });
  }
  if (isBlocked(`/${path.filter(Boolean).join("/")}`)) {
    return bffJson({ message: "Not found" }, { status: 404 });
  }

  const url = `/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`;
  const hasBody = request.method !== "GET" && request.method !== "DELETE";
  const body = hasBody ? await request.text() : undefined;

  try {
    const result = await withSession(request, (accessToken) =>
      upstream.request(request.method, url, {
        body,
        headers: { ...authorizationHeader(accessToken), "Content-Type": "application/json" },
      }),
    );
    return bffJson(result.data, { status: result.status });
  } catch (error) {
    return bffError(error);
  }
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
