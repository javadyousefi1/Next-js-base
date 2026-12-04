import { describe, expect, test } from "bun:test";

import { createDedupe } from "./dedupe-by-key";

describe("createDedupe", () => {
  test("parallel calls with the same key run the function once", async () => {
    const run = createDedupe<number>(50);
    let calls = 0;
    const fn = async () => {
      calls += 1;
      return calls;
    };
    const results = await Promise.all([run("a", fn), run("a", fn), run("a", fn)]);
    expect(results).toEqual([1, 1, 1]);
    expect(calls).toBe(1);
  });

  test("different keys run separately", async () => {
    const run = createDedupe<string>(50);
    expect(await Promise.all([run("a", async () => "x"), run("b", async () => "y")])).toEqual([
      "x",
      "y",
    ]);
  });

  test("a failure is not kept: the next call runs again", async () => {
    const run = createDedupe<string>(1000);
    const failing = run("a", () => Promise.reject(new Error("no")));
    expect(await failing.catch((error: Error) => error.message)).toBe("no");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(await run("a", async () => "ok")).toBe("ok");
  });

  test("the result is forgotten after keepMs", async () => {
    const run = createDedupe<number>(10);
    let calls = 0;
    const fn = async () => ++calls;
    await run("a", fn);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(await run("a", fn)).toBe(2);
  });
});
