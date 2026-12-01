import { describe, expect, test } from "bun:test";

import {
  authorizationHeader,
  meResponse,
  toOtpSendBody,
  toResendOtpBody,
  toVerifyOtpBody,
  tokenResponse,
} from "./auth.backend";

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** An unsigned JWT with the given payload (header and signature are placeholders). */
function jwt(payload: object) {
  return `${encode({ alg: "none" })}.${encode(payload)}.sig`;
}

/** Wraps a payload the way every online-shop-tools-api response is wrapped. */
const envelope = (data: unknown) => ({
  statusCode: 200,
  data,
  timestamp: new Date().toISOString(),
});

describe("tokenResponse", () => {
  test("reads the lifetime from the JWT `exp` claim", () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const accessToken = jwt({ sub: "1", exp });
    const result = tokenResponse.parse(envelope({ accessToken, isNew: false }));
    expect(result.accessToken).toBe(accessToken);
    expect(result.expiresInSeconds).toBeGreaterThan(3590);
    expect(result.expiresInSeconds).toBeLessThanOrEqual(3600);
  });

  test("leaves the lifetime undefined without an `exp` claim", () => {
    const result = tokenResponse.parse(envelope({ accessToken: jwt({ sub: "1" }), isNew: true }));
    expect(result.expiresInSeconds).toBeUndefined();
  });

  test("leaves the lifetime undefined for a token that is not a JWT", () => {
    const result = tokenResponse.parse(envelope({ accessToken: "garbage", isNew: false }));
    expect(result.expiresInSeconds).toBeUndefined();
  });

  test("an empty token is rejected", () => {
    expect(tokenResponse.safeParse(envelope({ accessToken: "", isNew: false })).success).toBe(
      false,
    );
  });
});

describe("meResponse", () => {
  test("unwraps the envelope and parses the backend's user shape as-is, whatever the role", () => {
    const user = { id: "u1", phone: "09120000000", role: "user", isVerified: true };
    expect(meResponse.parse(envelope(user))).toEqual(user);
  });
});

describe("request helpers", () => {
  test("every body sends `phone` (the backend's field name)", () => {
    expect(toOtpSendBody({ phone: "09120000000" })).toEqual({ phone: "09120000000" });
    expect(toResendOtpBody({ phone: "09120000000" })).toEqual({ phone: "09120000000" });
    expect(toVerifyOtpBody({ phone: "09120000000", otp: "1234" })).toEqual({
      phone: "09120000000",
      otp: "1234",
    });
  });

  test("the authorization header", () => {
    expect(authorizationHeader("at")).toEqual({ Authorization: "Bearer at" });
  });
});
