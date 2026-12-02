import { describe, expect, test } from "bun:test";

import { formatBytes, formatDuration, formatUsd, promptOf } from "./ai-call-format";

describe("AI usage formatting", () => {
  test("a single image's cost keeps four decimals, larger totals two", () => {
    expect(formatUsd(0.0414)).toBe("$0.0414");
    expect(formatUsd(12.5)).toBe("$12.50");
    expect(formatUsd(0)).toBe("$0.00");
    expect(formatUsd(null)).toBe("—");
  });
  test("durations read as ms, seconds or minutes", () => {
    expect(formatDuration(540)).toBe("۵۴۰ م‌ث");
    expect(formatDuration(31_250)).toBe("۳۱٫۳ ث");
    expect(formatDuration(125_000)).toBe("۲ د ۵ ث");
    expect(formatDuration(null)).toBe("—");
  });
  test("bytes scale to KB and MB", () => {
    expect(formatBytes(512)).toBe("۵۱۲ B");
    expect(formatBytes(2048)).toBe("۲ KB");
    expect(formatBytes(1_572_864)).toBe("۱٫۵ MB");
  });
  test("the prompt is read from a recorded request only when it is text", () => {
    expect(promptOf({ prompt: "make it white" })).toBe("make it white");
    expect(promptOf({ images: [] })).toBeNull();
    expect(promptOf(null)).toBeNull();
  });
});
