import { describe, expect, test } from "bun:test";

import { clientInitial } from "./client-initial";

describe("clientInitial", () => {
  test("the first letter of a person's name", () => {
    expect(clientInitial("مریم احمدی")).toBe("م");
  });

  test("a company's «شرکت» prefix is skipped", () => {
    expect(clientInitial("شرکت پارس تجارت آریا")).toBe("پ");
    expect(clientInitial("مؤسسه فرهنگی آیین")).toBe("م");
  });

  test("an empty name has no letter", () => {
    expect(clientInitial("  ")).toBe("");
  });
});
