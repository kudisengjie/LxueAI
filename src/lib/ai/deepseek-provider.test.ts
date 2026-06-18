import { describe, expect, it } from "vitest";
import { getDeepSeekConfig, getDeepSeekModelId } from "./deepseek-provider";

describe("DeepSeek provider configuration", () => {
  it("uses current DeepSeek defaults and allows model override", () => {
    expect(getDeepSeekConfig({ apiKey: "key" })).toMatchObject({
      apiKey: "key",
      baseURL: "https://api.deepseek.com",
      defaultModel: "deepseek-v4-flash",
    });

    expect(getDeepSeekModelId({ model: "deepseek-v4-pro" })).toBe("deepseek-v4-pro");
  });
});
