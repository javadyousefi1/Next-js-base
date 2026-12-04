import "server-only";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";

import { AUTH_COOKIES, REFRESH_TOKEN_TTL_SECONDS } from "@/config/auth";
import { env } from "@/env";
import type { SessionTokens } from "@/features/auth/schemas/auth.schema";

/** A `NextResponse.cookies` or the Route Handler `cookies()` store: both can set and delete. */
type CookieJar = Pick<NextResponse["cookies"], "set" | "delete">;

/**
 * `Secure` follows how the panel is served: browsers drop `Secure` cookies on plain http, so an
 * `http://` site (localhost, or a server reached by IP) gets a non-secure cookie and an `https://`
 * site a secure one. `AUTH_COOKIE_SECURE` overrides it.
 */
const secure = env.AUTH_COOKIE_SECURE ?? env.NEXT_PUBLIC_SITE_URL.startsWith("https://");

/** The tokens are only ever stored in httpOnly cookies: JavaScript in the browser can't read them. */
const baseCookie = { httpOnly: true, secure, sameSite: "lax", path: "/" } as const;

/** Expire the cookie a bit before the token so we never send an already-expired token. */
const EXPIRY_MARGIN_SECONDS = 30;

export function setAuthCookies(jar: CookieJar, tokens: SessionTokens): void {
  const accessTtl = tokens.accessExpiresInSeconds ?? env.AUTH_TOKEN_TTL_SECONDS;
  const refreshTtl = tokens.refreshExpiresInSeconds ?? REFRESH_TOKEN_TTL_SECONDS;

  jar.set(AUTH_COOKIES.accessToken, tokens.accessToken, {
    ...baseCookie,
    maxAge: Math.max(accessTtl - EXPIRY_MARGIN_SECONDS, EXPIRY_MARGIN_SECONDS),
  });
  jar.set(AUTH_COOKIES.refreshToken, tokens.refreshToken, {
    ...baseCookie,
    maxAge: Math.max(refreshTtl - EXPIRY_MARGIN_SECONDS, EXPIRY_MARGIN_SECONDS),
  });
}

export function clearAuthCookies(jar: CookieJar): void {
  jar.delete(AUTH_COOKIES.accessToken);
  jar.delete(AUTH_COOKIES.refreshToken);
}

/** Route handlers: read the access token from the incoming request. */
export function readAccessToken(request: NextRequest): string | undefined {
  return request.cookies.get(AUTH_COOKIES.accessToken)?.value;
}

/** Route handlers: read the refresh token from the incoming request. */
export function readRefreshToken(request: NextRequest): string | undefined {
  return request.cookies.get(AUTH_COOKIES.refreshToken)?.value;
}

/** Route handlers: the cookie store whose changes are merged into the response. */
export async function responseCookieJar(): Promise<CookieJar> {
  return cookies();
}

/** Server Components: read the access token (dynamic — must render inside `<Suspense>`). */
export async function getAccessToken(): Promise<string | undefined> {
  return (await cookies()).get(AUTH_COOKIES.accessToken)?.value;
}
