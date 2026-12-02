import { describe, expect, test } from "bun:test";

import { catalogTestInputSchema } from "./catalog-test.schema";

const photo = new File(["x"], "front.jpg", { type: "image/jpeg" });
const valid = {
  audience: "women",
  garmentType: "hoodie",
  material: "teddy",
  color: "charcoal",
  front: photo,
  back: null,
  worn: null,
};

describe("catalogTestInputSchema", () => {
  test("accepts a type, a material, a color and one photo", () => {
    expect(catalogTestInputSchema.safeParse(valid).success).toBe(true);
  });

  test("reports every missing field at once, photos included", () => {
    const result = catalogTestInputSchema.safeParse({
      ...valid,
      garmentType: null,
      material: null,
      color: null,
      front: null,
    });
    const fields = result.error?.issues.map(({ path }) => path[0]);
    expect(fields).toEqual(["garmentType", "material", "color", "photos"]);
  });

  test("rejects a type the backend does not know", () => {
    expect(catalogTestInputSchema.safeParse({ ...valid, garmentType: "hat" }).success).toBe(false);
  });
});
