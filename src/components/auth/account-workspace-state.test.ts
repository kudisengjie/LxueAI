import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("@/app/auth/actions", () => ({
  requestMagicLink: async () => ({ status: "idle" }),
  signOut: async () => undefined,
}));

import { AccountWorkspaceState } from "./account-workspace-state";

it("renders account details and usage inside the workspace", () => {
  const markup = renderToStaticMarkup(
    createElement(AccountWorkspaceState, {
      userEmail: "user@example.com",
      usage: {
        storageBytesUsed: 1024,
        dailyMessagesUsed: 3,
        dailyMessagesRemaining: 17,
        canSendMessage: true,
        quota: {
          dailyMessages: 20,
          storageBytes: 2048,
          maxFileBytes: 1024,
        },
      },
    }),
  );

  expect(markup).toContain("账户中心");
  expect(markup).toContain("user@example.com");
  expect(markup).toContain("17/20");
  expect(markup).toContain("1.0 KB / 2.0 KB");
});
