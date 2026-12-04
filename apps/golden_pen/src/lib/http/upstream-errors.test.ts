import { describe, expect, test } from "bun:test";

import { reasonText, upstreamErrors } from "./upstream-errors";

describe("upstreamErrors", () => {
  test("new API entries: description becomes the message", () => {
    const body = {
      message: "یک یا چند خطای اعتبارسنجی رخ داده است",
      errors: [{ code: "PredicateValidator", description: "رمز عبور باید شامل عدد باشد", type: 2 }],
    };
    expect(upstreamErrors(body, body.message)).toEqual([
      { code: "PredicateValidator", message: "رمز عبور باید شامل عدد باشد" },
    ]);
  });

  test("old `{ code, message }` entries and the problem shape still work", () => {
    expect(upstreamErrors({ errors: [{ code: "A", message: "متن" }] }, "x")).toEqual([
      { code: "A", message: "متن" },
    ]);
    expect(
      upstreamErrors({ title: "Users.InvitationRequired", detail: "حساب دارد" }, "حساب دارد"),
    ).toEqual([{ code: "Users.InvitationRequired", message: "حساب دارد" }]);
    expect(upstreamErrors(null, "x")).toBeUndefined();
  });
});

describe("reasonText", () => {
  test("joins distinct entry texts, else the fallback", () => {
    const errors = [
      { code: "A", message: "یک" },
      { code: "B", message: "یک" },
      { code: "C", message: "دو" },
    ];
    expect(reasonText(errors, "خلاصه")).toBe("یک دو");
    expect(reasonText([{ code: "A", message: "" }], "خلاصه")).toBe("خلاصه");
  });
});
