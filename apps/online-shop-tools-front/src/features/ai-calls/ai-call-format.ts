/** Display helpers for AI usage numbers (Persian digits; amounts stay left-to-right). */

/** `0.0414` → `$0.0414`; amounts under a dollar keep 4 decimals so one image's cost is readable. */
export function formatUsd(value: number | null): string {
  if (value === null) return "—";
  const digits = value !== 0 && Math.abs(value) < 1 ? 4 : 2;
  const amount = value.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `$${amount}`;
}

/** `540` → `۵۴۰ م‌ث`, `31_250` → `۳۱٫۳ ث`, `125_000` → `۲ د ۵ ث`. */
export function formatDuration(ms: number | null): string {
  if (ms === null) return "—";
  if (ms < 1000) return `${ms.toLocaleString("fa-IR")} م‌ث`;
  if (ms < 60_000) {
    return `${(ms / 1000).toLocaleString("fa-IR", { maximumFractionDigits: 1 })} ث`;
  }
  const seconds = Math.round(ms / 1000);
  const minutes = Math.floor(seconds / 60).toLocaleString("fa-IR");
  return `${minutes} د ${(seconds % 60).toLocaleString("fa-IR")} ث`;
}

/** The local time of day of an ISO timestamp, Persian digits: `۱۲:۴۴:۲۶`. */
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("fa-IR");
}

/** A count with Persian digits, or a dash when unknown. */
export function formatCount(value: number | null): string {
  return value === null ? "—" : value.toLocaleString("fa-IR");
}

/** `1_572_864` bytes → `۱٫۵ MB`. */
export function formatBytes(bytes: number | null): string {
  if (bytes === null) return "—";
  if (bytes < 1024) return `${bytes.toLocaleString("fa-IR")} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toLocaleString("fa-IR", { maximumFractionDigits: 0 })} KB`;
  return `${(kb / 1024).toLocaleString("fa-IR", { maximumFractionDigits: 1 })} MB`;
}

/** Pretty JSON for the details dialog. */
export function formatJson(value: unknown): string {
  return value === null || value === undefined ? "—" : JSON.stringify(value, null, 2);
}

/** The prompt sent with an OpenAI call, if the request recorded one. */
export function promptOf(request: unknown): string | null {
  // `request` is the backend's free-form JSON column: only a string `prompt` is used.
  // eslint-disable-next-line typescript/no-unsafe-type-assertion -- checked right below
  const prompt = (request as { prompt?: unknown } | null)?.prompt;
  return typeof prompt === "string" ? prompt : null;
}
