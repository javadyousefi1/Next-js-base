import { describe, expect, test } from "bun:test";

import { ApiError } from "@repo/http";

import { serverMessage, upstreamReason } from "./server-message";

const withErrors = (status: number) =>
  new ApiError("رمز عبور ضعیف است", { status, code: "VALIDATION", details: { errors: [] } });

describe("upstreamReason", () => {
  test("a 4xx forwarded with `errors` is the backend's reason", () => {
    expect(upstreamReason(withErrors(400))).toBe("رمز عبور ضعیف است");
  });

  test("no `errors`, a 5xx or a network error is not shown", () => {
    expect(
      upstreamReason(new ApiError("Invalid input", { status: 400, code: "VALIDATION" })),
    ).toBeNull();
    expect(upstreamReason(withErrors(502))).toBeNull();
    expect(
      upstreamReason(new ApiError("Network error", { status: null, code: "NETWORK" })),
    ).toBeNull();
    expect(upstreamReason(null)).toBeNull();
  });
});

describe("serverMessage", () => {
  test("400/409 show the server's text, other statuses the generic one", () => {
    expect(serverMessage(withErrors(400), "عمومی")).toBe("رمز عبور ضعیف است");
    expect(serverMessage(withErrors(403), "عمومی")).toBe("عمومی");
    expect(serverMessage(null, "عمومی")).toBeNull();
  });
});
