/** Pure helpers for `bffError`: upstream 4xx bodies → `{ code, message }` entries and one text. */

export type UpstreamError = { code: string; message: string };

/** One upstream error entry → `{ code, message }` (the new API sends `{ code, description, type }`). */
function toUpstreamError(entry: unknown, fallback: string): UpstreamError {
  const record =
    typeof entry === "object" && entry !== null ? (entry as Record<string, unknown>) : {};
  const text = [record.description, record.message, record.detail].find(
    (value): value is string => typeof value === "string" && value.trim() !== "",
  );
  return { code: typeof record.code === "string" ? record.code : "", message: text ?? fallback };
}

/**
 * The error list of an upstream error body as `{ code, message }`: the `errors` array (old
 * `{ code, message }` or new `{ code, description }`), else the problem shape (`title` = code,
 * `detail` = message) as a one-entry list. `undefined` when none.
 */
export function upstreamErrors(details: unknown, message: string): UpstreamError[] | undefined {
  if (!details || typeof details !== "object") return undefined;
  if ("errors" in details && Array.isArray(details.errors)) {
    return details.errors.map((entry) => toUpstreamError(entry, message));
  }
  const hasDetail = "detail" in details && typeof details.detail === "string";
  if (hasDetail && "title" in details && typeof details.title === "string") {
    return [{ code: details.title, message }];
  }
  return undefined;
}

/** The entries' texts (more specific than a summary like "one or more validation errors occurred"). */
export function reasonText(errors: readonly UpstreamError[], fallback: string): string {
  const reasons = [...new Set(errors.map((entry) => entry.message).filter((text) => text !== ""))];
  return reasons.length > 0 ? reasons.join(" ") : fallback;
}
