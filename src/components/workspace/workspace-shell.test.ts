import { Bot, Settings2, Shield } from "lucide-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/auth/actions", () => ({
  signOut: async () => undefined,
}));

import { WorkspaceHeader } from "./workspace-header";
import { WorkspaceSidebar } from "./workspace-sidebar";

it("renders a Codex-like sidebar with quick actions, sections, project and account", () => {
  const markup = renderToStaticMarkup(
    createElement(WorkspaceSidebar, {
      navigation: [
        {
          id: "chat",
          label: "对话",
          href: "/",
          icon: Bot,
          group: "primary",
        },
        {
          id: "models",
          label: "模型与 API",
          href: "/settings/models",
          icon: Settings2,
          group: "secondary",
        },
        {
          id: "admin",
          label: "管理后台",
          href: "/admin",
          icon: Shield,
          group: "secondary",
        },
      ],
      sessions: [
        {
          id: "s1",
          title: "测试会话",
          providerModelId: "deepseek-v4-flash",
          modelDisplayName: "DeepSeek V4 Flash",
          pinned: false,
          updatedAt: "2026-06-21T00:00:00.000Z",
        },
      ],
      authenticated: true,
      userEmail: "+86 138****8000",
    }),
  );

  expect(markup).toContain("新对话");
  expect(markup).toContain("搜索");
  expect(markup).toContain("已安排");
  expect(markup).toContain("插件");
  expect(markup).toContain("置顶");
  expect(markup).toContain("项目");
  expect(markup).toContain("对话");
  expect(markup).toContain("LxueAI");
  expect(markup).toContain("DeepSeek V4 Flash");
  expect(markup).toContain("+86 138****8000");
});

describe("WorkspaceHeader", () => {
  it("renders page title and signed-in account context", () => {
    const markup = renderToStaticMarkup(
      createElement(WorkspaceHeader, {
        title: "模型与 API",
        authenticated: true,
        userEmail: "+86 138****8000",
      }),
    );

    expect(markup).toContain("模型与 API");
    expect(markup).toContain("+86 138****8000");
    expect(markup).toContain("打开导航");
  });
});
