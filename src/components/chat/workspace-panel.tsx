"use client";

import {
  Database,
  Globe2,
  ImagePlus,
  Search,
  Settings,
  Snowflake,
  Upload,
  Wrench,
  X,
} from "lucide-react";
import { useRef } from "react";

import { LoginForm } from "@/components/auth/login-form";
import type { UsageSnapshot } from "@/lib/usage/repository";
import type { WorkspacePanelTab } from "./types";

export function WorkspacePanel(props: {
  activeTab: WorkspacePanelTab;
  onTabChange(tab: WorkspacePanelTab): void;
  mobileOpen: boolean;
  onClose(): void;
  authenticated: boolean;
  userEmail?: string | null;
  configured: boolean;
  visionEnabled: boolean;
  usage?: UsageSnapshot | null;
  uploadState: "idle" | "uploading" | "done" | "error";
  onUploadKnowledge(file: File): Promise<void>;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <aside className={`side-panel ${props.mobileOpen ? "is-open" : ""}`}>
      <button
        className="icon-button panel-mobile-close"
        type="button"
        onClick={props.onClose}
        aria-label="关闭工作区面板"
      >
        <X aria-hidden="true" size={17} />
      </button>
      <div className="panel-tabs">
        <button
          className={props.activeTab === "knowledge" ? "active" : ""}
          type="button"
          onClick={() => props.onTabChange("knowledge")}
          aria-label="知识库"
        >
          <Database aria-hidden="true" size={17} />
        </button>
        <button
          className={props.activeTab === "tools" ? "active" : ""}
          type="button"
          onClick={() => props.onTabChange("tools")}
          aria-label="工具"
        >
          <Wrench aria-hidden="true" size={17} />
        </button>
        <button
          className={props.activeTab === "settings" ? "active" : ""}
          type="button"
          onClick={() => props.onTabChange("settings")}
          aria-label="设置"
        >
          <Settings aria-hidden="true" size={17} />
        </button>
      </div>

      {props.activeTab === "knowledge" ? (
        <section className="panel-section">
          <h2>知识库</h2>
          <button
            className="upload-button"
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={
              !props.authenticated || props.uploadState === "uploading"
            }
          >
            <Upload aria-hidden="true" size={17} />
            {props.uploadState === "uploading" ? "上传中" : "上传文档"}
          </button>
          <input
            ref={fileInputRef}
            className="sr-only"
            type="file"
            accept=".pdf,.docx,.md,.txt,application/pdf,text/plain,text/markdown"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void props.onUploadKnowledge(file);
              event.target.value = "";
            }}
          />
          <p className="panel-metric">
            {props.usage
              ? `${formatBytes(props.usage.storageBytesUsed)} / ${formatBytes(props.usage.quota.storageBytes)}`
              : "等待连接"}
          </p>
          <p
            className={
              props.uploadState === "error" ? "form-error" : "form-note"
            }
          >
            {props.uploadState === "done"
              ? "文档已入库"
              : props.uploadState === "error"
                ? "上传失败"
                : ""}
          </p>
        </section>
      ) : null}

      {props.activeTab === "tools" ? (
        <section className="panel-section">
          <h2>可信工具</h2>
          <div className="tool-grid">
            <span>
              <Search size={15} /> 知识库检索
            </span>
            <span>
              <Globe2 size={15} /> Tavily 联网搜索
            </span>
            <span>
              <ImagePlus size={15} />{" "}
              {props.visionEnabled ? "图片理解" : "图片理解未配置"}
            </span>
            <span>
              <Wrench size={15} /> 安全计算
            </span>
            <span>
              <Snowflake size={15} /> 当前时间
            </span>
            <span>
              <Database size={15} /> 文档摘要
            </span>
          </div>
        </section>
      ) : null}

      {props.activeTab === "settings" ? (
        <section className="panel-section">
          <h2>设置</h2>
          {props.authenticated ? (
            <p className="panel-metric">{props.userEmail}</p>
          ) : (
            <LoginForm />
          )}
          <div className="quota-strip">
            <span>今日消息</span>
            <strong>
              {props.usage
                ? `${props.usage.dailyMessagesRemaining}/${props.usage.quota.dailyMessages}`
                : "--"}
            </strong>
          </div>
          {!props.configured ? (
            <p className="form-error">需要配置 Supabase 环境变量。</p>
          ) : null}
        </section>
      ) : null}
    </aside>
  );
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
