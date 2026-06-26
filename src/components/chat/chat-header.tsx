"use client";

import { Brain, Database, Menu, PanelRight, Sparkles, Wrench } from "lucide-react";
import Image from "next/image";

import type { AvailableChatModel } from "./types";

interface ChatHeaderProps {
  selectedModelId: string;
  models: AvailableChatModel[];
  onModelChange(modelId: string): void;
  onOpenKnowledge(): void;
  onOpenTools(): void;
  onOpenSession(): void;
  onOpenNavigation(): void;
}

export function ChatHeader({
  selectedModelId,
  models,
  onModelChange,
  onOpenKnowledge,
  onOpenTools,
  onOpenSession,
  onOpenNavigation,
}: ChatHeaderProps) {
  const selectedModel =
    models.find((model) => model.id === selectedModelId) ?? models[0];
  const sourceLabel = selectedModel?.source === "user" ? "用户密钥" : "平台密钥";
  const supportsReasoning = selectedModel?.capabilities.includes("reasoning");

  return (
    <header className="topbar chat-topbar">
      <button
        className="icon-button mobile-only"
        type="button"
        onClick={onOpenNavigation}
        aria-label="打开导航"
      >
        <Menu aria-hidden="true" size={19} />
      </button>

      <div className="topbar-title">
        <Image
          src="/lxueai-logo.png"
          alt=""
          className="topbar-logo"
          width={24}
          height={24}
        />
        <span>零雪AI 对话</span>
      </div>

      <label className="model-select-wrap">
        <span className="sr-only">选择模型</span>
        <select
          className="model-select"
          value={selectedModel?.id ?? ""}
          onChange={(event) => onModelChange(event.target.value)}
        >
          {models.map((model) => (
            <option key={model.id} value={model.id}>
              {model.displayName}
            </option>
          ))}
        </select>
      </label>

      <span className="credential-pill">
        <Sparkles aria-hidden="true" size={14} />
        {sourceLabel}
      </span>
      {supportsReasoning ? (
        <span className="credential-pill muted">
          <Brain aria-hidden="true" size={14} />
          深度思考
        </span>
      ) : null}

      <div className="topbar-actions">
        <button className="icon-button text-button" type="button" onClick={onOpenKnowledge}>
          <Database aria-hidden="true" size={16} />
          知识库
        </button>
        <button className="icon-button text-button" type="button" onClick={onOpenTools}>
          <Wrench aria-hidden="true" size={16} />
          工具
        </button>
        <button
          className="icon-button text-button"
          type="button"
          onClick={onOpenSession}
          aria-label="打开会话信息"
        >
          <PanelRight aria-hidden="true" size={16} />
          会话信息
        </button>
      </div>
    </header>
  );
}