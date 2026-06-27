import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { discoverOpenAICompatibleModels } from "./discovery";

describe("discoverOpenAICompatibleModels", () => {
  it("normalizes provider /models responses and merges official capabilities", async () => {
    const fetchJson = vi.fn().mockResolvedValue({
      data: [
        { id: "deepseek-v4-flash" },
        { id: "custom-chat" },
      ],
    });

    const models = await discoverOpenAICompatibleModels({
      baseUrl: "https://api.example.com/v1",
      apiKey: "sk-test-1234",
      officialModels: [
        {
          modelId: "deepseek-v4-flash",
          displayName: "DeepSeek V4 Flash",
          capabilities: ["chat", "reasoning", "tools"],
          source: "official_catalog",
          availability: "unverified",
        },
      ],
      fetchJson,
    });

    expect(fetchJson).toHaveBeenCalledWith(
      "https://api.example.com/v1/models",
      expect.objectContaining({
        headers: expect.objectContaining({ authorization: "Bearer sk-test-1234" }),
      }),
    );
    expect(models).toEqual([
      {
        modelId: "deepseek-v4-flash",
        displayName: "DeepSeek V4 Flash",
        capabilities: ["chat", "reasoning", "tools"],
        source: "provider_api",
        availability: "available",
      },
      {
        modelId: "custom-chat",
        displayName: "custom-chat",
        capabilities: ["chat"],
        source: "provider_api",
        availability: "available",
      },
    ]);
  });

  it("falls back to official catalog models when discovery returns no usable models", async () => {
    const models = await discoverOpenAICompatibleModels({
      baseUrl: "https://api.example.com/v1",
      apiKey: "sk-test-1234",
      officialModels: [
        {
          modelId: "kimi-k2.6",
          displayName: "Kimi K2.6",
          capabilities: ["chat", "vision"],
          source: "official_catalog",
          availability: "unverified",
        },
      ],
      fetchJson: vi.fn().mockResolvedValue({ data: [] }),
    });

    expect(models).toEqual([
      {
        modelId: "kimi-k2.6",
        displayName: "Kimi K2.6",
        capabilities: ["chat", "vision"],
        source: "official_catalog",
        availability: "unverified",
      },
    ]);
  });
});
