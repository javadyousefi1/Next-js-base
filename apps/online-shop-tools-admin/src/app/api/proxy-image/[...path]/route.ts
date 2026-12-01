import type { NextRequest } from "next/server";

import { env } from "@/env";
import { authorizationHeader } from "@/features/auth/auth.backend";
import { withSession } from "@/server/auth/session";
import { bffError } from "@/server/bff/responses";

/**
 * Streams a private image (pose/background/model photo) from the backend, with the access
 * token. Binary bodies can't go through the JSON-only `/api/proxy`: `HttpClient` always reads
 * the response as text/JSON, which would corrupt the bytes.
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
      return new Response(upstreamResponse.body, {
        status: upstreamResponse.status,
        headers: {
          "Content-Type":
            upstreamResponse.headers.get("content-type") ?? "application/octet-stream",
          "Cache-Control": "private, no-store",
        },
      });
    });
  } catch (error) {
    return bffError(error);
  }
}
