import { describe, expect, test } from "bun:test";

import {
  otpSendInputSchema,
  otpVerifyInputSchema,
  phoneSchema,
  toLatinDigits,
} from "./auth.schema";

describe("toLatinDigits", () => {
  test("converts Persian and Arabic-Indic digits", () => {
    expect(toLatinDigits("۰۹۱۲۳۴۵۶۷۸۹")).toBe("09123456789");
    expect(toLatinDigits("٠٩١٢٣٤٥٦٧٨٩")).toBe("09123456789");
  });
});

describe("phoneSchema", () => {
  test("accepts a valid number, trimmed and converted", () => {
    expect(phoneSchema.parse("09123456789")).toBe("09123456789");
    expect(phoneSchema.parse(" ۰۹۱۲۳۴۵۶۷۸۹ ")).toBe("09123456789");
  });

  test("rejects anything else", () => {
    for (const value of ["0912345678", "091234567890", "9123456789", "abc", ""]) {
      expect(phoneSchema.safeParse(value).success).toBe(false);
    }
  });
});

describe("otpSendInputSchema / otpVerifyInputSchema", () => {
  test("the 4-digit code is converted from Persian digits", () => {
    const phone = "09123456789";
    expect(otpVerifyInputSchema.parse({ phone, otp: "۱۲۳۴" }).otp).toBe("1234");
    expect(otpVerifyInputSchema.safeParse({ phone, otp: "1234" }).success).toBe(true);
  });

  test("the code must be exactly 4 digits", () => {
    const phone = "09123456789";
    expect(otpVerifyInputSchema.safeParse({ phone, otp: "123" }).success).toBe(false);
    expect(otpVerifyInputSchema.safeParse({ phone, otp: "12345" }).success).toBe(false);
    expect(otpVerifyInputSchema.safeParse({ phone, otp: "12ab" }).success).toBe(false);
  });

  test("otpSendInputSchema needs only the phone", () => {
    expect(otpSendInputSchema.parse({ phone: "09123456789" })).toEqual({ phone: "09123456789" });
  });
});
