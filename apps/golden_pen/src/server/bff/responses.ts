import "server-only";
import { toApiError } from "@repo/http";
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";

import { reasonText, upstreamErrors } from "@/lib/http/upstream-errors";
import { clearAuthCookies } from "@/server/auth/cookies";

const NO_STORE = { "Cache-Control": "no-store" };

/** Statuses that must not have a body (`Response.json` throws for them, e.g. a forwarded 204). */
const NULL_BODY_STATUSES = new Set([204, 205, 304]);

/** JSON response from a BFF route. */
export function bffJson(body: unknown, { status = 200 }: { status?: number } = {}): NextResponse {
  return NULL_BODY_STATUSES.has(status)
    ? new NextResponse(null, { status, headers: NO_STORE })
    : NextResponse.json(body, { status, headers: NO_STORE });
}

/**
 * Maps any error to a safe JSON response. Upstream messages are forwarded for 4xx; 5xx and
 * unknown errors never leak internals. A 401 also clears the auth cookie (session is over).
 */
export function bffError(error: unknown): NextResponse {
  // Never swallow Next.js control-flow errors (prerender bailouts, redirect, notFound).
  unstable_rethrow(error);
  const apiError = toApiError(error);
  const status = apiError.status ?? 502;
  const message = status >= 500 ? "Upstream service error" : apiError.message;

  if (status >= 500 || apiError.status === null) console.error("[bff]", apiError);

  const headers: Record<string, string> = { ...NO_STORE };
  if (apiError.retryAfterSeconds) headers["Retry-After"] = String(apiError.retryAfterSeconds);

  // 4xx: the upstream error codes (ProblemDetails `errors[]` or `title`) too, so the browser can map error codes.
  const errors = status < 500 ? upstreamErrors(apiError.details, message) : undefined;
  const text = errors ? reasonText(errors, message) : message;
  const response = NextResponse.json(errors ? { message: text, errors } : { message }, {
    status,
    headers,
  });
  if (apiError.code === "UNAUTHORIZED") clearAuthCookies(response.cookies);
  return response;
}
