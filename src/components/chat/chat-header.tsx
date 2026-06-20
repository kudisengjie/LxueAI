"use client";

import { Brain, Menu, PanelRight, Zap } from "lucide-react";
import Image from "next/image";

import type { ChatMode } from "./types";

export function ChatHeader(props: {
  mode: ChatMode;
  onModeChange(mode: ChatMode): void;
  onOpenHistory(): void;
  onOpenSettings(): void;
}) {
  return (
    <header className="topbar">
      <button
        className="icon-button mobile-only"
        type="button"
        onClick={props.onOpenHistory}
        aria-label="打开历史"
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

      <div
        className="mode-switch"
        role="group"
        aria-label="选择回答模式"
      >
        <button
          className={props.mode === "fast" ? "active" : ""}
          type="button"
          aria-pressed={props.mode === "fast"}
          onClick={() => props.onModeChange("fast")}
        >
          <Zap aria-hidden="true" size={14} />
          <span>快速</span>
        </button>
        <button
          className={props.mode === "thinking" ? "active" : ""}
          type="button"
          aria-pressed={props.mode === "thinking"}
          onClick={() => props.onModeChange("thinking")}
        >
          <Brain aria-hidden="true" size={14} />
          <span className="mode-label-long">深度思考</span>
          <span className="mode-label-short">深度</span>
        </button>
      </div>

      <button
        className="icon-button"
        type="button"
        onClick={props.onOpenSettings}
        aria-label="打开设置"
      >
        <PanelRight aria-hidden="true" size={18} />
      </button>
    </header>
  );
}
