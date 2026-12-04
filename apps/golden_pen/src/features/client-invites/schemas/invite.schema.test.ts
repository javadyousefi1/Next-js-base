import { describe, expect, test } from "bun:test";

import { inviteFormSchema } from "./invite.schema";

const empty = { firstName: "", lastName: "", phoneNumber: "", expiresInDays: "", note: "" };

const issues = (override: object) => {
  const result = inviteFormSchema.safeParse({ ...empty, ...override });
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe("inviteFormSchema", () => {
  test("all empty is a generic link", () => {
    expect(inviteFormSchema.parse(empty)).toEqual({
      firstName: "",
      lastName: "",
      phoneNumber: "",
      expiresInDays: null,
      note: "",
    });
  });

  test("a phone needs a first name", () => {
    expect(issues({ phoneNumber: "09123456789" })).toEqual(["firstNameRequired"]);
    expect(issues({ phoneNumber: "09123456789", firstName: "علی" })).toEqual([]);
  });

  test("a name needs a phone (a generic link has no name)", () => {
    expect(issues({ firstName: "علی" })).toEqual(["phoneRequired"]);
    expect(issues({ lastName: "رضایی" })).toEqual(["phoneRequired"]);
  });

  test("the phone is validated and Persian digits are accepted", () => {
    expect(issues({ phoneNumber: "123", firstName: "علی" })).toEqual(["phoneInvalid"]);
    expect(
      inviteFormSchema.parse({ ...empty, phoneNumber: "۰۹۱۲۳۴۵۶۷۸۹", firstName: "علی" })
        .phoneNumber,
    ).toBe("09123456789");
  });

  test("expiresInDays is 1 to 90", () => {
    expect(inviteFormSchema.parse({ ...empty, expiresInDays: "۳۰" }).expiresInDays).toBe(30);
    for (const value of ["0", "91", "abc", "1.5"]) {
      expect(issues({ expiresInDays: value })).toEqual(["expiresInvalid"]);
    }
  });

  test("the note is at most 2000 characters", () => {
    expect(issues({ note: "ا".repeat(2000) })).toEqual([]);
    expect(issues({ note: "ا".repeat(2001) })).toEqual(["noteTooLong"]);
  });
});
