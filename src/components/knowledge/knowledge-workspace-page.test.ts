import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { KnowledgeWorkspacePage } from "./knowledge-workspace-page";


describe("KnowledgeWorkspacePage", () => {
  it("renders full knowledge management without inventing a document list", () => {
    const markup = renderToStaticMarkup(
      createElement(KnowledgeWorkspacePage, {
        authenticated: true,
        configured: true,
        usage: null,
        uploadState: "idle",
        reindexState: "idle",
        onUploadKnowledge: async () => undefined,
        onReindexKnowledge: async () => undefined,
      }),
    );

    expect(markup).toContain("知识库管理");
    expect(markup).toContain("上传文档");
    expect(markup).toContain("重建索引");
    expect(markup).toContain("存储额度");
    expect(markup).not.toContain("文档列表");
  });
});