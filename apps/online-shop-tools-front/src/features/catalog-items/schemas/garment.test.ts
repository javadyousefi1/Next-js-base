import { describe, expect, test } from "bun:test";

import { GARMENT_CATEGORIES, GARMENT_TYPE_KEYS, garmentTypesOf } from "./garment";

describe("garmentTypesOf", () => {
  test("lists a category's types in form order", () => {
    expect(garmentTypesOf("full_body")).toEqual(["dress", "jumpsuit"]);
    expect(garmentTypesOf("top")[0]).toBe("t_shirt");
  });

  test("every type belongs to exactly one category", () => {
    const listed = GARMENT_CATEGORIES.flatMap((category) => garmentTypesOf(category));
    expect(listed.toSorted()).toEqual([...GARMENT_TYPE_KEYS].toSorted());
  });
});
