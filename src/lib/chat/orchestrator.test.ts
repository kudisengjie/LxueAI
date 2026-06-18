import { describe, expect, it } from "vitest";

import { buildChatGenerationConfig } from "./orchestrator";

describe("buildChatGenerationConfig", () => {
  it("omits temperature for thinking mode", () => {
    expect(
      buildChatGenerationConfig({
        mode: "thinking",
        userId: "u1",
        evidence: [],
      }),
    ).not.toHaveProperty("temperature");
  });

  it("adds evidence instructions and fast temperature", () => {
    const result = buildChatGenerationConfig({
      mode: "fast",
      userId: "u1",
      evidence: [
        {
          id: "w1",
          kind: "web",
          title: "Source",
          content: "Fact",
        },
      ],
    });

    expect(result.temperature).toBe(0.3);
    expect(result.system).toContain("Source");
    expect(result.system).toContain("[1]");
  });

  it("maps the product mode to the real provider request body", () => {
    const result = buildChatGenerationConfig({
      mode: "thinking",
      userId: "u1",
      evidence: [],
    });

    expect(result).toMatchObject({
      model: "deepseek-v4-pro",
      providerRequestBody: {
        thinking: { type: "enabled" },
        reasoning_effort: "high",
        user_id: "u1",
      },
    });
  });
});
