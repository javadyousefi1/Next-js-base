/**
 * Shares ONE in-flight call per key: `run(key, fn)` calls `fn` the first time and hands the same
 * promise to every caller with that key until `keepMs` after it settles (a failure is forgotten
 * at once, so it can be retried). Used for refresh tokens, which are rotated on use: two parallel
 * requests with the same refresh token must not both spend it.
 */
export function createDedupe<T>(keepMs: number) {
  const calls = new Map<string, Promise<T>>();

  return (key: string, fn: () => Promise<T>): Promise<T> => {
    const existing = calls.get(key);
    if (existing) return existing;

    const call = fn();
    calls.set(key, call);
    void forgetLater(call, () => calls.delete(key), keepMs);
    return call;
  };
}

/** Drops a key at once when the call failed, `keepMs` after it succeeded. */
async function forgetLater(call: Promise<unknown>, forget: () => void, keepMs: number) {
  try {
    await call;
  } catch {
    forget();
    return;
  }
  setTimeout(forget, keepMs).unref?.();
}
