import { describe, expect, test } from "bun:test";

import { shortInviteLink } from "./invite-link";

describe("shortInviteLink", () => {
  test("keeps the token behind «…/join/»", () => {
    expect(shortInviteLink("https://goldenpenai.com/join/k7m2p9qa")).toBe("…/join/k7m2p9qa");
  });

  test("ignores a trailing slash", () => {
    expect(shortInviteLink("https://goldenpenai.com/join/k7m2p9qa/")).toBe("…/join/k7m2p9qa");
  });
});
