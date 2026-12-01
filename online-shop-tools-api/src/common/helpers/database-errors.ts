/** PostgreSQL and network error codes meaning the database cannot be reached. */
const OUTAGE_CODES = new Set([
  "57P01", // admin_shutdown
  "57P02", // crash_shutdown
  "57P03", // cannot_connect_now
  "53300", // too_many_connections
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "EPIPE",
  "ENOTFOUND",
  "EAI_AGAIN",
]);

/** Errors that succeed when retried: serialization failure, deadlock, lock not available. */
const TRANSIENT_CODES = new Set(["40001", "40P01", "55P03"]);

function errorCode(error: unknown): string {
  const { code, driverError } = (error ?? {}) as {
    code?: unknown;
    driverError?: { code?: unknown };
  };
  return String(driverError?.code ?? code ?? "");
}

export function isDatabaseOutage(error: unknown): boolean {
  const code = errorCode(error);
  const message = error instanceof Error ? error.message : "";
  return (
    code.startsWith("08") || // connection_exception class
    OUTAGE_CODES.has(code) ||
    /Connection terminated|timeout exceeded when trying to connect|not queryable/i.test(message)
  );
}

export function isTransientDatabaseError(error: unknown): boolean {
  return TRANSIENT_CODES.has(errorCode(error));
}
