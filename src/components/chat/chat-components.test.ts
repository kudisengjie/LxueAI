import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Composer } from "./composer";
import { MessageList } from "./message-list";

const noop = () => undefined;

describe("chat recovery states", () => {
  it("shows failed image analysis details and keeps removal available", () => {
    const image = new File(["image"], "chart.png", { type: "image/png" });
    const markup = renderToStaticMarkup(
      createElement(Composer, {
        input: "分析这张图",
        onInputChange: noop,
        pendingAttachments: [
          {
            localId: "local-1",
            file: image,
            previewUrl: "blob:preview",
            status: "failed",
            error: "图片格式不受支持",
          },
        ],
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
      }),
    );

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
});
