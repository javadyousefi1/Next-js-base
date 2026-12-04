import type { NextRequest } from "next/server";

import { authorizationHeader } from "@/features/auth/auth.backend";
import { withSession } from "@/server/auth/session";
import { bffError, bffJson } from "@/server/bff/responses";
import { upstream } from "@/server/http/upstream";

/**
 * The only multipart upload endpoints of the backend: creating a pose, a background or a model,
 * a model's base photo in a pose (new or replacing), and the admin's free catalog test. The form's `endpoint` field picks one; anything else is refused.
 */
const ALLOWED_ENDPOINTS = new Set([
  "/api/poses",
  "/api/backgrounds",
  "/api/models",
  "/admin/model-poses",
  "/admin/catalog-items/test",
]);

/**
 * BFF upload: forwards a multipart form to the upstream with the access token. The generic
 * `/api/proxy` is JSON-only, so file uploads get their own route.
 */
export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  if (!form) return bffJson({ message: "Invalid form" }, { status: 400 });

  const endpoint = form.get("endpoint");
  if (typeof endpoint !== "string" || !ALLOWED_ENDPOINTS.has(endpoint)) {
    return bffJson({ message: "Invalid endpoint" }, { status: 400 });
  }
  form.delete("endpoint");

  try {
    const result = await withSession(request, (accessToken) =>
      upstream.request("POST", endpoint, {
        body: form,
        headers: authorizationHeader(accessToken),
      }),
    );
    return bffJson(result.data, { status: result.status });
  } catch (error) {
    return bffError(error);
  }
}
