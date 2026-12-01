/**
 * Runs once when the Next.js server boots, before it handles any request.
 * Validates env vars (`src/env.ts`): a misconfigured server exits at start, not mid-request.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Next.js only logs a failing `register` and answers every request with 500 — exit instead.
    await import("./env").catch((error: unknown) => {
      console.error(error);
      process.exit(1);
    });
  }
}
