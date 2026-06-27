import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminWorkspacePage } from "./admin-workspace-page";

describe("AdminWorkspacePage", () => {
  it("renders admin operations without exposing internal errors", () => {
    const markup = renderToStaticMarkup(
      createElement(AdminWorkspacePage, {
        authorized: true,
        overview: {
          providers: [{ id: "provider-1", name: "DeepSeek", enabled: true, connected: true, models: 2 }],
          settings: { userCredentialsEnabled: true, customOpenAIEnabled: true, userKeyBypassesDailyQuota: true },
          health: [{ label: "Supabase", status: "ok", detail: "已连接" }],
          users: [{ id: "user-1", email: "admin@example.com", role: "admin" }],
          auditEvents: [{ id: "audit-1", action: "provider.discover", targetType: "provider", createdAt: "2026-06-26T00:00:00.000Z" }],
        },
      }),
    );

    expect(markup).toContain("管理员后台");
    expect(markup).toContain("平台供应商连接");
    expect(markup).toContain("模型发现");
    expect(markup).toContain("用户角色");
    expect(markup).toContain("策略");
    expect(markup).toContain("健康状态");
    expect(markup).toContain("审计日志");
    expect(markup).not.toContain("stack");
  });
});
