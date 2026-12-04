import { describe, expect, test } from "bun:test";

import { clientFormSchema } from "./client.schema";

const valid = {
  type: "1",
  displayName: "مریم احمدی",
  nationalId: "۰۰۷۲۴۵۸۸۱۳",
  phoneNumber: "۰۹۱۲۳۴۵۶۷۸۹",
  email: "",
  address: "",
  referralSource: "",
  intakeSubject: "",
};

const issues = (override: object) => {
  const result = clientFormSchema.safeParse({ ...valid, ...override });
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe("clientFormSchema", () => {
  test("accepts Persian digits and turns empty optional fields into null", () => {
    expect(clientFormSchema.parse(valid)).toMatchObject({
      nationalId: "0072458813",
      phoneNumber: "09123456789",
      email: null,
      address: null,
    });
  });

  test("an individual needs a 10 digit national id", () => {
    expect(issues({ nationalId: "123" })).toEqual(["nationalIdInvalid"]);
    expect(issues({ nationalId: "10103456789" })).toEqual(["nationalIdInvalid"]);
  });

  test("a legal entity needs an 11 digit company id", () => {
    expect(issues({ type: "2", nationalId: "10103456789" })).toEqual([]);
    expect(issues({ type: "2", nationalId: "0072458813" })).toEqual(["companyIdInvalid"]);
  });

  test("checks the name, the phone and the email", () => {
    expect(issues({ displayName: " " })).toEqual(["nameRequired"]);
    expect(issues({ phoneNumber: "123" })).toEqual(["phoneInvalid"]);
    expect(issues({ phoneNumber: "9123456789" })).toEqual(["phoneInvalid"]);
    // A landline is a valid client phone too.
    expect(issues({ phoneNumber: "۰۲۱۸۸۷۶۵۴۳۲" })).toEqual([]);
    expect(issues({ email: "nope" })).toEqual(["emailInvalid"]);
    expect(issues({ email: "a@b.com" })).toEqual([]);
  });
});
