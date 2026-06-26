"use client";

import { Database, Globe2, ImagePlus, Search, Wrench } from "lucide-react";

import { WorkspaceDrawer } from "./workspace-drawer";

interface ToolsDrawerProps {
  open: boolean;
  visionEnabled: boolean;
  webEnabled: boolean;
  knowledgeEnabled: boolean;
  onClose(): void;
}

export function ToolsDrawer({
  open,
  visionEnabled,
  webEnabled,
  knowledgeEnabled,
  onClose,
}: ToolsDrawerProps) {
  return (
    <WorkspaceDrawer
      open={open}
      title="可用工具"
      description="当前对话可调用的能力会显示在这里。"
      onClose={onClose}
    >
      <div className="tool-grid drawer-tool-grid">
        {knowledgeEnabled ? (
          <span>
            <Search size={15} /> 知识库检索
          </span>
        ) : null}
        {webEnabled ? (
          <span>
            <Globe2 size={15} /> 联网搜索
          </span>
        ) : null}
        {visionEnabled ? (
          <span>
            <ImagePlus size={15} /> 图片理解已启用
          </span>
        ) : (
          <span className="is-muted">
            <ImagePlus size={15} /> 图片理解未启用
          </span>
        )}
        <span>
          <Wrench size={15} /> 安全工具调用
        </span>
        <span>
          <Database size={15} /> 文档摘要
        </span>
      </div>
    </WorkspaceDrawer>
  );
}