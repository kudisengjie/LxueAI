import { describe, expect, it } from "vitest";
import { buildDeepSeekModeConfig } from "./deepseek-mode";

describe("buildDeepSeekModeConfig", () => {
  it("builds the fast mode configuration", () => {
    expect(buildDeepSeekModeConfig("fast", "user-1")).toEqual({
      model: "deepseek-v4-flash",
      temperature: 0.3,
      requestBody: {
        thinking: { type: "disabled" },
        user_id: "user-1",
      },
    });
  });

  it("builds the thinking mode configuration without temperature", () => {
    const config = buildDeepSeekModeConfig("thinking", "user-1");

    expect(config).toEqual({
      model: "deepseek-v4-pro",
      requestBody: {
        thinking: { type: "enabled" },
        reasoning_effort: "high",
        user_id: "user-1",
      },
    });
    expect(config).not.toHaveProperty("temperature");
  });
});
