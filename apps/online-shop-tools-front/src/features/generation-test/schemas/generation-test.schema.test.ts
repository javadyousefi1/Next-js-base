import { describe, expect, test } from "bun:test";

import { generationTestInputSchema } from "./generation-test.schema";

describe("generationTestInputSchema", () => {
  test("accepts the four choices", () => {
    const valid = {
      catalogId: "c",
      modelId: "m",
      poseId: "p",
      backgroundId: "b",
      strategy: "base-edit",
    };
    expect(generationTestInputSchema.safeParse(valid).success).toBe(true);
  });

  test("reports every missing choice at once", () => {
    const result = generationTestInputSchema.safeParse({
      catalogId: null,
      modelId: "m",
      poseId: null,
      backgroundId: null,
      strategy: "full-generation",
    });
    expect(result.error?.issues.map(({ path }) => path[0])).toEqual([
      "catalogId",
      "poseId",
      "backgroundId",
    ]);
  });
});
