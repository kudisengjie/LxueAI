import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PageHeader, StatusBadge } from "./primitives";
import { WorkspaceDialog } from "./workspace-dialog";
import { WorkspaceDrawer } from "./workspace-drawer";

const noop = () => undefined;

describe("workspace components", () => {
  it("renders an open WorkspaceDialog with accessible modal markup and content", () => {
    const markup = renderToStaticMarkup(
      createElement(
        WorkspaceDialog,
        {
          open: true,
          title: "连接设置",
          onClose: noop,
        },
        "选择模型服务商",
      ),
    );

    expect(markup).toContain('role="dialog"');
    expect(markup).toContain('aria-modal="true"');
    expect(markup).toContain("workspace-dialog-backdrop");
    expect(markup).toContain("连接设置");
    expect(markup).toContain("选择模型服务商");
  });

  it("renders StatusBadge status text, not color alone", () => {
    const successStatusProps: ComponentProps<typeof StatusBadge> = {
      tone: "success",
      children: "连接正常",
    };
    const markup = renderToStaticMarkup(
      createElement(StatusBadge, successStatusProps),
    );

    expect(markup).toContain("连接正常");
    expect(markup).toContain('data-tone="success"');
  });

  it("renders an open WorkspaceDrawer with accessible dialog markup and content", () => {
    const markup = renderToStaticMarkup(
      createElement(
        WorkspaceDrawer,
        {
          open: true,
          title: "知识库详情",
          onClose: noop,
        },
        "最近同步记录",
      ),
    );

    expect(markup).toContain('role="dialog"');
    expect(markup).toContain('aria-modal="true"');
    expect(markup).toContain("知识库详情");
    expect(markup).toContain("最近同步记录");
  });

  it("renders PageHeader eyebrow, title, description, and actions", () => {
    const markup = renderToStaticMarkup(
      createElement(PageHeader, {
        eyebrow: "工作台",
        title: "模型管理",
        description: "集中管理多模型服务商配置。",
        actions: createElement("button", { type: "button" }, "新增服务商"),
      }),
    );

    expect(markup).toContain("page-eyebrow");
    expect(markup).toContain("工作台");
    expect(markup).toContain("<h1>模型管理</h1>");
    expect(markup).toContain("集中管理多模型服务商配置。");
    expect(markup).toContain("page-actions");
    expect(markup).toContain("新增服务商");
  });
  it("requires visible text for status badges", () => {
    // @ts-expect-error StatusBadge requires visible status text.
    const propsWithoutVisibleText: ComponentProps<typeof StatusBadge> = {
      tone: "success",
    };

    expect(propsWithoutVisibleText.tone).toBe("success");
  });
});


