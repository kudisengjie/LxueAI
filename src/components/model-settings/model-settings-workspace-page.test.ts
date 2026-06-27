import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { ModelSettingsProvider } from "@/lib/model-settings/types";
import { ModelSettingsWorkspacePage } from "./model-settings-workspace-page";

const deepSeekProvider: ModelSettingsProvider = {
  id: "provider-1",
  slug: "deepseek",
  displayName: "DeepSeek",
  kind: "llm" as const,
  officialUrl: "https://www.deepseek.com/",
  apiKeyUrl: "https://platform.deepseek.com/",
  defaultBaseUrl: "https://api.deepseek.com",
  supportsDynamicDiscovery: true,
  credential: { last4: "1234", status: "valid" as const, enabled: true },
  models: [
    {
      id: "model-1",
      modelId: "deepseek-v4-flash",
      displayName: "DeepSeek V4 Flash",
      capabilities: ["chat", "reasoning", "tools"],
      source: "user" as const,
      enabled: true,
    },
  ],
};

describe("ModelSettingsWorkspacePage", () => {
  it("renders provider API management with official key links and model discovery", () => {
    const markup = renderToStaticMarkup(
      createElement(ModelSettingsWorkspacePage, {
        authenticated: true,
        configured: true,
        providers: [deepSeekProvider],
      }),
    );

    expect(markup).toContain("模型与 API");
    expect(markup).toContain("DeepSeek");
    expect(markup).toContain("前往官网获取");
    expect(markup).toContain("自动发现模型");
    expect(markup).toContain("DeepSeek V4 Flash");
    expect(markup).not.toContain("百度千帆");
  });

  it("shows local API key setup guidance when Supabase persistence is not configured", () => {
    const markup = renderToStaticMarkup(
      createElement(ModelSettingsWorkspacePage, {
        authenticated: true,
        configured: false,
        providers: [deepSeekProvider],
      }),
    );

    expect(markup).toContain("本地 API 测试");
    expect(markup).toContain("DEEPSEEK_API_KEY");
    expect(markup).toContain(".env.local");
    expect(markup).not.toContain("需要配置 Supabase");
  });
});



