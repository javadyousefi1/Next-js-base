import { describe, expect, test } from "bun:test";

import { isPublicRoute, ROUTES, sanitizeCallbackUrl } from "./routes";

describe("only login is public; every other page needs a session", () => {
  test("login is public, panel pages are not", () => {
    expect(isPublicRoute(ROUTES.login)).toBe(true);
    expect(isPublicRoute(ROUTES.dashboard)).toBe(false);
    expect(isPublicRoute(ROUTES.users)).toBe(false);
  });
  test("missing or unsafe callbacks lead to the dashboard", () => {
    for (const value of [
      undefined,
      null,
      "",
      "https://example.com",
      "//example.com",
      "/\\example.com",
    ]) {
      expect(sanitizeCallbackUrl(value)).toBe(ROUTES.dashboard);
    }
    expect(sanitizeCallbackUrl(ROUTES.settings)).toBe(ROUTES.settings);
  });
});
