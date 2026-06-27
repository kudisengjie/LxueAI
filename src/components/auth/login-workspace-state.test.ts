import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("@/app/auth/actions", () => ({
  requestPhoneOtp: async () => ({ status: "idle" }),
  signOut: async () => undefined,
}));

import { LoginWorkspaceState } from "./login-workspace-state";

it("renders phone login in the central workspace rather than email magic link", () => {
  const markup = renderToStaticMarkup(
    createElement(LoginWorkspaceState, { configured: true }),
  );

  expect(markup).toContain("登录零雪AI");
  expect(markup).toContain("手机号登录");
  expect(markup).toContain("输入手机号");
  expect(markup).toContain("lxueai-logo.png");
  expect(markup).not.toContain("邮箱登录");
  expect(markup).not.toContain("Magic Link");
  expect(markup).not.toContain("side-panel");
});

it("renders local testing guidance instead of blocking on Supabase when missing", () => {
  const markup = renderToStaticMarkup(
    createElement(LoginWorkspaceState, { configured: false }),
  );

  expect(markup).toContain("本地测试模式");
  expect(markup).toContain("DEEPSEEK_API_KEY");
  expect(markup).not.toContain("需要配置 Supabase");
});
