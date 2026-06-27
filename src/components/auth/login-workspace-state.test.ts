import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("@/app/auth/actions", () => ({
  requestMagicLink: async () => ({ status: "idle" }),
  signOut: async () => undefined,
}));

import { LoginWorkspaceState } from "./login-workspace-state";

it("renders login in the central workspace rather than a side panel", () => {
  const markup = renderToStaticMarkup(
    createElement(LoginWorkspaceState, { configured: true }),
  );

  expect(markup).toContain("登录零雪AI");
  expect(markup).toContain("邮箱登录");
  expect(markup).toContain("lxueai-logo.png");
  expect(markup).not.toContain("side-panel");
});

it("renders configuration guidance when Supabase is missing", () => {
  const markup = renderToStaticMarkup(
    createElement(LoginWorkspaceState, { configured: false }),
  );

  expect(markup).toContain("需要配置 Supabase");
  expect(markup).toContain("NEXT_PUBLIC_SUPABASE_URL");
});
