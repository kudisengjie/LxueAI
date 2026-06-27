import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { KnowledgeDrawer } from "@/components/workspace/knowledge-drawer";
import { ChatHeader } from "./chat-header";
import { Composer } from "./composer";
import { MessageList } from "./message-list";

const noop = () => undefined;

function renderComposer(overrides: Partial<Parameters<typeof Composer>[0]> = {}) {
  return renderToStaticMarkup(
    createElement(Composer, {
      input: "分析这张图",
      onInputChange: noop,
      pendingAttachments: [],
      onAddFiles: noop,
      onRemoveAttachment: noop,
      onSend: async () => undefined,
      onStop: noop,
      authenticated: true,
      configured: true,
      visionEnabled: true,
      useKnowledge: true,
      useWeb: false,
      onToggleKnowledge: noop,
      onToggleWeb: noop,
      busy: false,
      ...overrides,
    }),
  );
}

describe("chat recovery states", () => {
  it("shows failed image analysis details and keeps removal available", () => {
    const image = new File(["image"], "chart.png", { type: "image/png" });
    const markup = renderComposer({
      pendingAttachments: [
        {
          localId: "local-1",
          file: image,
          previewUrl: "blob:preview",
          status: "failed",
          error: "图片格式不受支持",
        },
      ],
    });

    expect(markup).toContain("图片格式不受支持");
    expect(markup).toContain("再次发送时会重试");
    expect(markup).toContain('aria-label="移除 chart.png"');
  });

  it("offers a retry action after a model response error", () => {
    const markup = renderToStaticMarkup(
      createElement(MessageList, {
        messages: [],
        busy: false,
        authenticated: true,
        error: new Error("模型响应超时"),
        onRetry: noop,
      }),
    );

    expect(markup).toContain("模型响应超时");
    expect(markup).toContain("重试");
  });

  it("keeps the composer usable in local testing mode without Supabase", () => {
    const markup = renderComposer({ configured: false, input: "你好" });

    expect(markup).toContain("向零雪AI提问");
    expect(markup).not.toContain("disabled=\"\"");
    expect(markup).not.toContain("登录后开始对话");
  });
});

describe("Codex style chat header", () => {
  it("renders the current model, credential source and drawer actions", () => {
    const markup = renderToStaticMarkup(
      createElement(ChatHeader, {
        selectedModelId: "m1",
        models: [
          {
            id: "m1",
            displayName: "DeepSeek V4 Flash",
            source: "user",
            capabilities: ["chat", "reasoning", "tools"],
          },
        ],
        onModelChange: noop,
        onOpenKnowledge: noop,
        onOpenTools: noop,
        onOpenSession: noop,
        onOpenNavigation: noop,
      }),
    );

    expect(markup).toContain("DeepSeek V4 Flash");
    expect(markup).toContain("用户密钥");
    expect(markup).toContain("会话信息");
    expect(markup).toContain("知识库");
    expect(markup).toContain("工具");
  });
});

describe("workspace drawers", () => {
  it("renders knowledge upload and storage state in a drawer", () => {
    const markup = renderToStaticMarkup(
      createElement(KnowledgeDrawer, {
        open: true,
        authenticated: true,
        uploadState: "idle",
        usage: null,
        onClose: noop,
        onUploadKnowledge: async () => undefined,
      }),
    );

    expect(markup).toContain("知识库");
    expect(markup).toContain("上传文档");
    expect(markup).toContain("存储额度");
  });
});
