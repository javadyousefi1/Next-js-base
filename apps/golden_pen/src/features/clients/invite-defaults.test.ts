import { describe, expect, test } from "bun:test";

import { inviteDefaultsFor } from "./invite-defaults";

describe("inviteDefaultsFor", () => {
  test("splits an individual's name and normalizes the phone digits", () => {
    expect(
      inviteDefaultsFor({ type: "1", displayName: "مریم  احمدی نژاد", phoneNumber: "۰۹۱۲۳۴۵۶۷۸۹" }),
    ).toEqual({ firstName: "مریم", lastName: "احمدی نژاد", phoneNumber: "09123456789" });
  });

  test("a legal entity keeps its whole name as the first name", () => {
    expect(
      inviteDefaultsFor({ type: "2", displayName: "شرکت پارس", phoneNumber: "09123456789" }),
    ).toEqual({ firstName: "شرکت پارس", lastName: "", phoneNumber: "09123456789" });
  });
});
