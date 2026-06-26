import { Bot, Settings2, Shield } from "lucide-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/auth/actions", () => ({
  signOut: async () => undefined,
}));

import { WorkspaceHeader } from "./workspace-header";
import { WorkspaceSidebar } from "./workspace-sidebar";

it("renders branding, new chat, sessions, models and authorized admin link", () => {
  const markup = renderToStaticMarkup(
    createElement(WorkspaceSidebar, {
      navigation: [
        {
          id: "chat",
          label: "\u5bf9\u8bdd",
          href: "/",
          icon: Bot,
          group: "primary",
        },
        {
          id: "models",
          label: "\u6a21\u578b\u4e0e API",
          href: "/settings/models",
          icon: Settings2,
          group: "secondary",
        },
        {
          id: "admin",
          label: "\u7ba1\u7406\u540e\u53f0",
          href: "/admin",
          icon: Shield,
          group: "secondary",
        },
      ],
      sessions: [
        {
          id: "s1",
          title: "\u6d4b\u8bd5\u4f1a\u8bdd",
          providerModelId: "deepseek-v4-flash",
          modelDisplayName: "DeepSeek V4 Flash",
          pinned: false,
          updatedAt: "2026-06-21T00:00:00.000Z",
        },
      ],
      authenticated: true,
      userEmail: "owner@example.com",
    }),
  );

  expect(markup).toContain("\u96f6\u96eaAI");
  expect(markup).toContain("\u65b0\u5efa\u5bf9\u8bdd");
  expect(markup).toContain("DeepSeek V4 Flash");
  expect(markup).toContain("\u7ba1\u7406\u540e\u53f0");
});

describe("WorkspaceHeader", () => {
  it("renders page title and signed-in account context", () => {
    const markup = renderToStaticMarkup(
      createElement(WorkspaceHeader, {
        title: "\u6a21\u578b\u4e0e API",
        authenticated: true,
        userEmail: "owner@example.com",
      }),
    );

    expect(markup).toContain("\u6a21\u578b\u4e0e API");
    expect(markup).toContain("owner@example.com");
    expect(markup).toContain("\u6253\u5f00\u5bfc\u822a");
  });
});