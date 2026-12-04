import { describe, expect, test } from "bun:test";

import {
  authorizationHeader,
  loginResponse,
  meResponse,
  REGISTER_ROLE_ID,
  toLogoutBody,
  toOtpSendBody,
  toPasswordLoginBody,
  toRefreshBody,
  toRegisterBody,
  toVerifyOtpBody,
  tokensResponse,
} from "./auth.backend";

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** An unsigned JWT with the given payload (header and signature are placeholders). */
function jwt(payload: object) {
  return `${encode({ alg: "none" })}.${encode(payload)}.sig`;
}

describe("tokensResponse", () => {
  test("reads both lifetimes from the JWT `exp` claims", () => {
    const now = Math.floor(Date.now() / 1000);
    const accessToken = jwt({ sub: "1", exp: now + 3600 });
    const refreshToken = jwt({ sub: "1", exp: now + 86_400 });
    const result = tokensResponse.parse({ accessToken, refreshToken });
    expect(result.accessToken).toBe(accessToken);
    expect(result.refreshToken).toBe(refreshToken);
    expect(result.accessExpiresInSeconds).toBeGreaterThan(3590);
    expect(result.accessExpiresInSeconds).toBeLessThanOrEqual(3600);
    expect(result.refreshExpiresInSeconds).toBeGreaterThan(86_390);
  });

  test("leaves a lifetime undefined without an `exp` claim or for a token that is not a JWT", () => {
    const result = tokensResponse.parse({
      accessToken: jwt({ sub: "1" }),
      refreshToken: "garbage",
    });
    expect(result.accessExpiresInSeconds).toBeUndefined();
    expect(result.refreshExpiresInSeconds).toBeUndefined();
    expect(
      tokensResponse.parse({ accessToken: "a.!!!.c", refreshToken: "x" }).accessExpiresInSeconds,
    ).toBeUndefined();
  });

  test("an empty token is rejected", () => {
    expect(tokensResponse.safeParse({ accessToken: "", refreshToken: "r" }).success).toBe(false);
    expect(tokensResponse.safeParse({ accessToken: "a", refreshToken: "" }).success).toBe(false);
  });
});

describe("loginResponse", () => {
  test("with a password the tokens are set", () => {
    const result = loginResponse.parse({
      requiresOtp: false,
      tokens: { accessToken: "a", refreshToken: "r" },
    });
    expect(result.requiresOtp).toBe(false);
    expect(result.tokens?.refreshToken).toBe("r");
  });

  test("without a password an SMS code is required and tokens are null", () => {
    expect(loginResponse.parse({ requiresOtp: true, tokens: null })).toEqual({
      requiresOtp: true,
      tokens: null,
    });
  });
});

describe("meResponse", () => {
  const info = {
    id: "7d2f0c8e-0000-4000-8000-000000000001",
    fullName: "Ada Lovelace",
    firstName: "Ada",
    lastName: "Lovelace",
    phoneNumber: "09120000000",
    roles: ["super-admin"],
    email: null,
    username: null,
    avatarUrl: null,
  };

  test("maps GetUserRsDto to the session user", () => {
    expect(meResponse.parse({ info, identity: null })).toEqual({
      id: info.id,
      fullName: "Ada Lovelace",
      firstName: "Ada",
      lastName: "Lovelace",
      phoneNumber: "09120000000",
      roles: ["super-admin"],
      avatarUrl: null,
    });
  });

  test("falls back to the phone number when the id is missing", () => {
    const { id: _id, ...withoutId } = info;
    expect(meResponse.parse({ info: withoutId }).id).toBe("09120000000");
  });

  test("copes with null names and roles", () => {
    const user = meResponse.parse({
      info: {
        phoneNumber: "09120000000",
        fullName: null,
        firstName: null,
        lastName: null,
        roles: null,
      },
    });
    expect(user).toMatchObject({ fullName: "09120000000", firstName: "", lastName: "", roles: [] });
  });

  test("builds the full name from the parts when the backend sends none", () => {
    const user = meResponse.parse({ info: { ...info, fullName: null } });
    expect(user.fullName).toBe("Ada Lovelace");
  });
});

describe("request helpers", () => {
  test("password login sends the phone and the password", () => {
    expect(toPasswordLoginBody({ phoneNumber: "09120000000", password: "pw" })).toEqual({
      phoneNumber: "09120000000",
      password: "pw",
    });
  });

  test("OTP send (and resend) posts the phone to request-otp", () => {
    expect(toOtpSendBody({ phoneNumber: "09120000000" })).toEqual({ phoneNumber: "09120000000" });
  });

  test("verify, refresh and logout bodies", () => {
    expect(toVerifyOtpBody({ phoneNumber: "09120000000", code: "123456" })).toEqual({
      phoneNumber: "09120000000",
      code: "123456",
    });
    expect(toRefreshBody("rt")).toEqual({ refreshToken: "rt" });
    expect(toLogoutBody("rt")).toEqual({ refreshToken: "rt" });
  });

  test("register sends `phone`, the lawyer role id and the password", () => {
    expect(
      toRegisterBody({
        firstName: "Ada",
        lastName: "L",
        phoneNumber: "09120000000",
        password: "pw",
      }),
    ).toEqual({
      firstName: "Ada",
      lastName: "L",
      phone: "09120000000",
      roleId: REGISTER_ROLE_ID,
      password: "pw",
    });
    expect(REGISTER_ROLE_ID).toBe(2);
  });

  test("the bearer header", () => {
    expect(authorizationHeader("at")).toEqual({ Authorization: "Bearer at" });
  });
});
