import { describe, expect, it } from "vitest";
import {
  getDeepSeekConfig,
  getDeepSeekLanguageModel,
  getDeepSeekModelId,
} from "./deepseek-provider";

describe("DeepSeek provider configuration", () => {
  it("uses current DeepSeek defaults and allows model override", () => {
    expect(getDeepSeekConfig({ apiKey: "key" })).toMatchObject({
      apiKey: "key",
      baseURL: "https://api.deepseek.com",
      defaultModel: "deepseek-v4-flash",
    });

    expect(getDeepSeekModelId({ model: "deepseek-v4-pro" })).toBe("deepseek-v4-pro");
  });

  it("creates the requested language model with provider request options", () => {
    const previousKey = process.env.DEEPSEEK_API_KEY;
    process.env.DEEPSEEK_API_KEY = "key";

    try {
      const model = getDeepSeekLanguageModel("deepseek-v4-pro", {
        thinking: { type: "enabled" },
      });
      expect(model.modelId).toBe("deepseek-v4-pro");
    } finally {
      process.env.DEEPSEEK_API_KEY = previousKey;
    }
  });
});
