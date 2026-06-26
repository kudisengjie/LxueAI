"use client";

import { Database, ExternalLink, Upload } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useRef } from "react";

import type { UsageSnapshot } from "@/lib/usage/repository";
import { WorkspaceDrawer } from "./workspace-drawer";

export type KnowledgeUploadState = "idle" | "uploading" | "done" | "error";

interface KnowledgeDrawerProps {
  open: boolean;
  authenticated: boolean;
  uploadState: KnowledgeUploadState;
  usage?: UsageSnapshot | null;
  onClose(): void;
  onUploadKnowledge(file: File): Promise<void>;
}

export function KnowledgeDrawer({
  open,
  authenticated,
  uploadState,
  usage,
  onClose,
  onUploadKnowledge,
}: KnowledgeDrawerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <WorkspaceDrawer
      open={open}
      title="知识库"
      description="上传文档，让零雪AI 在回答时调用你的资料。"
      onClose={onClose}
      footer={
        <Link className="drawer-link-button" href={"/knowledge" as Route} onClick={onClose}>
          完整管理
          <ExternalLink aria-hidden="true" size={14} />
        </Link>
      }
    >
      <div className="drawer-stack">
        <button
          className="upload-button"
          type="button"
          disabled={!authenticated || uploadState === "uploading"}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload aria-hidden="true" size={17} />
          {uploadState === "uploading" ? "上传中" : "上传文档"}
        </button>
        <input
          ref={fileInputRef}
          className="sr-only"
          type="file"
          accept=".pdf,.docx,.md,.txt,application/pdf,text/plain,text/markdown"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void onUploadKnowledge(file);
            event.target.value = "";
          }}
        />
        <MetricCard
          icon={<Database aria-hidden="true" size={16} />}
          label="存储额度"
          value={
            usage
              ? `${formatBytes(usage.storageBytesUsed)} / ${formatBytes(usage.quota.storageBytes)}`
              : "等待连接"
          }
        />
        {uploadState === "done" ? <p className="form-note">文档已入库。</p> : null}
        {uploadState === "error" ? <p className="form-error">上传失败，请重试。</p> : null}
        {!authenticated ? <p className="form-note">登录后可以上传个人知识库文档。</p> : null}
      </div>
    </WorkspaceDrawer>
  );
}

function MetricCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="drawer-metric-card">
      <span>{icon}</span>
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
      </div>
    </div>
  );
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}