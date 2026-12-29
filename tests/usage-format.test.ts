import { describe, expect, test } from "bun:test";
import { formatUsage, usageHasCost } from "../src/shared/usageFormat.ts";

describe("usage formatting", () => {
  test("formats exact token counts with en-US grouping", () => {
    expect(formatUsage({ input_tokens: 2616, output_tokens: 10 })).toBe("2,616 in / 10 out");
    expect(formatUsage({ input_tokens: 1_000_000, output_tokens: 1234 })).toBe(
      "1,000,000 in / 1,234 out",
    );
  });

  test("omits the cost segment when cost is absent, null, or not finite", () => {
    const costs = [
      undefined,
      null,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      "0.001",
    ];
    for (const cost of costs) {
      const usage = { input_tokens: 2616, output_tokens: 10, cost };
      expect(formatUsage(usage)).toBe("2,616 in / 10 out");
      expect(usageHasCost(usage)).toBe(false);
    }
    expect(formatUsage({ input_tokens: 2616, output_tokens: 10 })).not.toContain("cost");
  });

  test("includes a zero cost and reports that a finite cost exists", () => {
    const usage = { input_tokens: 2616, output_tokens: 10, cost: 0 };
    expect(formatUsage(usage)).toBe("2,616 in / 10 out · cost 0");
    expect(usageHasCost(usage)).toBe(true);
  });

  test("appends a clean finite cost part", () => {
    const usage = { input_tokens: 2616, output_tokens: 10, cost: 0.001 };
    expect(formatUsage(usage)).toBe("2,616 in / 10 out · cost 0.001");
    expect(usageHasCost(usage)).toBe(true);
    expect(formatUsage({ input_tokens: 0, output_tokens: 0, cost: 12.5 })).toBe(
      "0 in / 0 out · cost 12.5",
    );
  });

  test("handles missing or invalid token counts without undefined or NaN", () => {
    expect(formatUsage({})).toBe("? in / ? out");
    expect(formatUsage(undefined)).toBe("? in / ? out");
    expect(formatUsage(null)).toBe("? in / ? out");
    expect(formatUsage({ input_tokens: null, output_tokens: Number.NaN })).toBe(
      "? in / ? out",
    );
    expect(formatUsage({ input_tokens: 2616 })).toBe("2,616 in / ? out");
    expect(formatUsage({ output_tokens: 10, cost: 0.001 })).toBe(
      "? in / 10 out · cost 0.001",
    );
    expect(formatUsage({ input_tokens: 0, output_tokens: 0 })).toBe("0 in / 0 out");
    for (const text of [
      formatUsage({}),
      formatUsage({ input_tokens: Number.POSITIVE_INFINITY, output_tokens: undefined }),
    ]) {
      expect(text).not.toContain("undefined");
      expect(text).not.toContain("NaN");
    }
    expect(usageHasCost({})).toBe(false);
    expect(usageHasCost(undefined)).toBe(false);
  });
});
