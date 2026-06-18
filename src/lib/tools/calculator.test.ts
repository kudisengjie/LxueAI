import { describe, expect, it } from "vitest";
import { calculateExpression } from "./calculator";

describe("calculateExpression", () => {
  it("evaluates safe arithmetic expressions", () => {
    expect(calculateExpression("2 + 3 * (4 + 1)")).toBe(17);
  });

  it("rejects non arithmetic input", () => {
    expect(() => calculateExpression("process.exit()")).toThrow("Only arithmetic expressions are allowed");
  });
});
