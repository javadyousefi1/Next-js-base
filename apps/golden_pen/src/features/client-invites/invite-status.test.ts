import { describe, expect, test } from "bun:test";

import { daysLeft, inviteStatusOf } from "./invite-status";

const NOW = Date.parse("2026-12-04T10:00:00Z");
const FUTURE = "2026-12-10T10:00:00Z";
const PAST = "2026-12-01T10:00:00Z";
const link = { isValid: true, expiresAt: FUTURE, isDeleted: false };

describe("inviteStatusOf", () => {
  test("an unused, unrevoked, unexpired link is active", () => {
    expect(inviteStatusOf(link, NOW)).toBe("active");
  });

  test("used wins over revoked and expired", () => {
    const used = { ...link, usedAt: PAST, revokedAt: PAST, isValid: false, expiresAt: PAST };
    expect(inviteStatusOf(used, NOW)).toBe("used");
  });

  test("revoked wins over expired", () => {
    expect(inviteStatusOf({ ...link, revokedAt: PAST, isValid: false, expiresAt: PAST }, NOW)).toBe(
      "revoked",
    );
  });

  test("expired by the flag or by the date", () => {
    expect(inviteStatusOf({ ...link, isValid: false }, NOW)).toBe("expired");
    expect(inviteStatusOf({ ...link, expiresAt: PAST }, NOW)).toBe("expired");
  });

  test("deleted wins over everything", () => {
    expect(inviteStatusOf({ ...link, usedAt: PAST, isDeleted: true }, NOW)).toBe("deleted");
  });
});

describe("daysLeft", () => {
  test("rounds up, never goes negative", () => {
    expect(daysLeft(FUTURE, NOW)).toBe(6);
    expect(daysLeft("2026-12-04T12:00:00Z", NOW)).toBe(1);
    expect(daysLeft(PAST, NOW)).toBe(0);
    expect(daysLeft("nope", NOW)).toBe(0);
  });
});
