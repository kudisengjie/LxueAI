import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ModelSettingsWorkspacePage } from "./model-settings-workspace-page";

describe("ModelSettingsWorkspacePage", () => {
  it("renders provider API management with official key links and model discovery", () => {
    const markup = renderToStaticMarkup(
      createElement(ModelSettingsWorkspacePage, {
        authenticated: true,
        configured: true,
        providers: [
          {
            id: "provider-1",
            slug: "deepseek",
            displayName: "DeepSeek",
            kind: "llm",
            officialUrl: "https://www.deepseek.com/",
            apiKeyUrl: "https://platform.deepseek.com/",
            defaultBaseUrl: "https://api.deepseek.com",
            supportsDynamicDiscovery: true,
            credential: { last4: "1234", status: "valid", enabled: true },
            models: [
              {
                id: "model-1",
                modelId: "deepseek-v4-flash",
                displayName: "DeepSeek V4 Flash",
                capabilities: ["chat", "reasoning", "tools"],
                source: "user",
                enabled: true,
              },
            ],
          },
        ],
      }),
    );

    expect(markup).toContain("模型与 API");
    expect(markup).toContain("DeepSeek");
    expect(markup).toContain("前往官网获取");
    expect(markup).toContain("自动发现模型");
    expect(markup).toContain("DeepSeek V4 Flash");
    expect(markup).not.toContain("百度千帆");
  });
});
