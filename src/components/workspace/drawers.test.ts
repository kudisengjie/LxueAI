import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { KnowledgeDrawer } from "./knowledge-drawer";
import { SessionDrawer } from "./session-drawer";
import { ToolsDrawer } from "./tools-drawer";

const noop = () => undefined;

describe("workspace drawers", () => {
  it("renders knowledge upload and storage state", () => {
    const markup = renderToStaticMarkup(
      createElement(KnowledgeDrawer, {
        open: true,
        authenticated: true,
        uploadState: "idle",
        usage: {
          storageBytesUsed: 1024,
          dailyMessagesUsed: 13,
          dailyMessagesRemaining: 7,
          canSendMessage: true,
          quota: {
            storageBytes: 2048,
            dailyMessages: 20,
            maxFileBytes: 1024,
          },
        },
        onClose: noop,
        onUploadKnowledge: async () => undefined,
      }),
    );

    expect(markup).toContain("知识库");
    expect(markup).toContain("上传文档");
    expect(markup).toContain("1.0 KB / 2.0 KB");
  });

  it("renders enabled tool capabilities without unavailable image actions", () => {
    const markup = renderToStaticMarkup(
      createElement(ToolsDrawer, {
        open: true,
        visionEnabled: false,
        webEnabled: true,
        knowledgeEnabled: true,
        onClose: noop,
      }),
    );

    expect(markup).toContain("可用工具");
    expect(markup).toContain("联网搜索");
    expect(markup).toContain("知识库检索");
    expect(markup).not.toContain("图片理解已启用");
    expect(markup).not.toContain("图片理解未启用");
  });

  it("renders session model, credential source and usage", () => {
    const markup = renderToStaticMarkup(
      createElement(SessionDrawer, {
        open: true,
        modelName: "DeepSeek V4 Flash",
        credentialSource: "user",
        usage: {
          storageBytesUsed: 0,
          dailyMessagesUsed: 5,
          dailyMessagesRemaining: 5,
          canSendMessage: true,
          quota: {
            storageBytes: 1000,
            dailyMessages: 10,
            maxFileBytes: 1000,
          },
        },
        fallbackActive: false,
        onClose: noop,
      }),
    );

    expect(markup).toContain("会话信息");
    expect(markup).toContain("DeepSeek V4 Flash");
    expect(markup).toContain("用户密钥");
    expect(markup).toContain("5/10");
  });
});