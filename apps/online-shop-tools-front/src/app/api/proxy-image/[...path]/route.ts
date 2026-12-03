import type { NextRequest } from "next/server";

import { env } from "@/env";
import { authorizationHeader } from "@/features/auth/auth.backend";
import { withSession } from "@/server/auth/session";
import { bffError } from "@/server/bff/responses";

/**
 * Streams a private binary file from the backend, with the access token: an image
 * (pose/background/model photo) or a download (a catalog item's or generation's zip — its
 * `Content-Disposition`/`Content-Length` are passed on). Binary bodies can't go through the
 * JSON-only `/api/proxy`: `HttpClient` always reads the response as text/JSON, which would
 * corrupt the bytes.
 */
export async function GET(
  request: NextRequest,
  context: RouteContext<"/api/proxy-image/[...path]">,
) {
  const { path } = await context.params;
  if (path.some((segment) => segment === "." || segment === "..")) {
    return new Response("Invalid path", { status: 400 });
  }

  try {
    return await withSession(request, async (accessToken) => {
      const url = `${env.API_BASE_URL.replace(/\/+$/, "")}/${path.map(encodeURIComponent).join("/")}`;
      const upstreamResponse = await fetch(url, { headers: authorizationHeader(accessToken) });
      if (!upstreamResponse.ok || !upstreamResponse.body) {
        return new Response(null, { status: upstreamResponse.status });
      }
      const headers = new Headers({
        "Content-Type": upstreamResponse.headers.get("content-type") ?? "application/octet-stream",
        "Cache-Control": "private, no-store",
      });
      for (const name of ["content-disposition", "content-length"]) {
        const value = upstreamResponse.headers.get(name);
        if (value) headers.set(name, value);
      }
      return new Response(upstreamResponse.body, { status: upstreamResponse.status, headers });
    });
  } catch (error) {
    return bffError(error);
  }
}
