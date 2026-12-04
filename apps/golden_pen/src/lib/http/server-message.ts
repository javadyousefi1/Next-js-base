import type { ApiError } from "@repo/http";

/**
 * The reason the server itself gave, or `null`. The BFF forwards an upstream 4xx with its `errors` list
 * and puts the most specific text in `message` (`bffError`), so a message with `errors` came from the
 * backend; one without (network, BFF's own checks, 5xx) is not shown to the user.
 */
export function upstreamReason(error: ApiError | null): string | null {
  if (!error?.message || error.status === null || error.status >= 500) return null;
  const details = error.details;
  const fromServer =
    typeof details === "object" &&
    details !== null &&
    "errors" in details &&
    Array.isArray(details.errors);
  return fromServer ? error.message : null;
}

/** 400/409: the server's reason when it sent one; anything else (or no error): the generic text. */
export function serverMessage(error: ApiError | null, generic: string): string | null {
  if (!error) return null;
  if (error.status === 400 || error.status === 409)
    return upstreamReason(error) ?? (error.message || generic);
  return generic;
}
