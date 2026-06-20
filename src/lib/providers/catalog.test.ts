import { describe, expect, it } from "vitest";

import {
  getProviderDefinition,
  listProviderDefinitions,
  mergeModelCapabilities,
} from "./catalog";

describe("provider catalog", () => {
  it("contains the approved providers and excludes Baidu Qianfan", () => {
    expect(getProviderDefinition("deepseek").defaultBaseUrl).toBe(
      "https://api.deepseek.com",
    );
    expect(getProviderDefinition("custom-openai").kind).toBe("custom");
    expect(() => getProviderDefinition("qianfan")).toThrow(
      "Unsupported provider",
    );
    expect(
      listProviderDefinitions().map((provider) => provider.slug),
    ).toEqual([
      "deepseek",
      "kimi",
      "zhipu",
      "minimax",
      "hunyuan",
      "qwen",
      "mimo",
      "tavily",
      "bocha",
      "custom-openai",
    ]);
  });

  it("keeps the code catalog aligned with the approved database seeds", () => {
    expect(
      getProviderDefinition("deepseek").fallbackModels,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          modelId: "deepseek-v4-flash",
          capabilities: ["chat", "reasoning", "tools"],
        }),
        expect.objectContaining({
          modelId: "deepseek-v4-pro",
          capabilities: ["chat", "reasoning", "tools"],
        }),
      ]),
    );
    expect(
      getProviderDefinition("minimax").fallbackModels.find(
        (model) => model.modelId === "MiniMax-M3",
      )?.capabilities,
    ).not.toContain("vision");
    expect(
      getProviderDefinition("zhipu").fallbackModels.find(
        (model) => model.modelId === "embedding-3",
      )?.capabilities,
    ).toEqual(["embedding"]);
  });

  it("marks fallback models as unverified official-catalog entries", () => {
    for (const provider of listProviderDefinitions()) {
      for (const model of provider.fallbackModels) {
        expect(model.source).toBe("official_catalog");
        expect(model.availability).toBe("unverified");
      }
    }
  });

  it("merges API metadata with official capabilities deterministically", () => {
    expect(
      mergeModelCapabilities(
        ["tools", "chat"],
        ["chat", "reasoning", "tools"],
      ),
    ).toEqual(["chat", "reasoning", "tools"]);
  });
});
