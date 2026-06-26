"use client";

import { Database, RefreshCw, Upload } from "lucide-react";
import { useRef, useState } from "react";

import { PageHeader, SectionPanel, StatusBadge } from "@/components/workspace/primitives";
import type { UsageSnapshot } from "@/lib/usage/repository";
import type { KnowledgeUploadState } from "@/components/workspace/knowledge-drawer";

type ReindexState = "idle" | "indexing" | "done" | "error";

interface KnowledgeWorkspacePageProps {
  authenticated: boolean;
  configured: boolean;
  usage?: UsageSnapshot | null;
  uploadState?: KnowledgeUploadState;
  reindexState?: ReindexState;
  onUploadKnowledge?(file: File): Promise<void>;
  onReindexKnowledge?(documentId: string): Promise<void>;
}

export function KnowledgeWorkspacePage({
  authenticated,
  configured,
  usage,
  uploadState = "idle",
  reindexState = "idle",
  onUploadKnowledge,
  onReindexKnowledge,
}: KnowledgeWorkspacePageProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [currentUploadState, setCurrentUploadState] = useState(uploadState);
  const [currentReindexState, setCurrentReindexState] = useState(reindexState);
  const [documentId, setDocumentId] = useState("");

  async function upload(file: File) {
    setCurrentUploadState("uploading");
    try {
      if (onUploadKnowledge) {
        await onUploadKnowledge(file);
      } else {
        const formData = new FormData();
        formData.append("file", file);
        const response = await fetch("/api/knowledge/upload", {
          method: "POST",
          body: formData,
        });
        if (!response.ok) throw new Error("Upload failed");
      }
      setCurrentUploadState("done");
    } catch {
      setCurrentUploadState("error");
    }
  }

  async function reindex() {
    const trimmed = documentId.trim();
    if (!trimmed) return;

    setCurrentReindexState("indexing");
    try {
      if (onReindexKnowledge) {
        await onReindexKnowledge(trimmed);
      } else {
        const response = await fetch("/api/knowledge/reindex", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ documentId: trimmed }),
        });
        if (!response.ok) throw new Error("Reindex failed");
      }
      setCurrentReindexState("done");
    } catch {
      setCurrentReindexState("error");
    }
  }

  return (
    <div className="knowledge-workspace-page">
      <PageHeader
        eyebrow="Knowledge"
        title="知识库管理"
        description="上传可被对话调用的资料，查看存储额度，并在需要时按文档 ID 重建索引。"
        actions={
          configured ? (
            <StatusBadge tone={authenticated ? "success" : "warning"}>
              {authenticated ? "已连接" : "需要登录"}
            </StatusBadge>
          ) : (
            <StatusBadge tone="error">未配置</StatusBadge>
          )
        }
      />

      <div className="knowledge-grid">
        <SectionPanel className="knowledge-card">
          <div className="knowledge-card-title">
            <Upload aria-hidden="true" size={18} />
            <h2>上传文档</h2>
          </div>
          <p>支持 PDF、DOCX、Markdown 和纯文本。上传完成后，对话中的知识库开关会调用这些资料。</p>
          <button
            className="upload-button"
            type="button"
            disabled={!authenticated || !configured || currentUploadState === "uploading"}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload aria-hidden="true" size={17} />
            {currentUploadState === "uploading" ? "上传中" : "上传文档"}
          </button>
          <input
            ref={fileInputRef}
            className="sr-only"
            type="file"
            accept=".pdf,.docx,.md,.txt,application/pdf,text/plain,text/markdown"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
              event.target.value = "";
            }}
          />
          {currentUploadState === "done" ? <p className="form-note">文档已入库。</p> : null}
          {currentUploadState === "error" ? <p className="form-error">上传失败，请重试。</p> : null}
        </SectionPanel>

        <SectionPanel className="knowledge-card">
          <div className="knowledge-card-title">
            <RefreshCw aria-hidden="true" size={18} />
            <h2>重建索引</h2>
          </div>
          <p>当前后端没有批量浏览接口，因此这里按已知文档 ID 触发重建索引。</p>
          <label className="knowledge-input-label">
            文档 ID
            <input
              value={documentId}
              onChange={(event) => setDocumentId(event.target.value)}
              placeholder="输入 documentId"
            />
          </label>
          <button
            className="upload-button secondary"
            type="button"
            disabled={!authenticated || !configured || !documentId.trim() || currentReindexState === "indexing"}
            onClick={() => void reindex()}
          >
            <RefreshCw aria-hidden="true" size={17} />
            {currentReindexState === "indexing" ? "索引中" : "重建索引"}
          </button>
          {currentReindexState === "done" ? <p className="form-note">索引已重建。</p> : null}
          {currentReindexState === "error" ? <p className="form-error">重建失败，请检查文档 ID。</p> : null}
        </SectionPanel>

        <SectionPanel className="knowledge-card">
          <div className="knowledge-card-title">
            <Database aria-hidden="true" size={18} />
            <h2>存储额度</h2>
          </div>
          <p className="knowledge-quota">
            {usage
              ? `${formatBytes(usage.storageBytesUsed)} / ${formatBytes(usage.quota.storageBytes)}`
              : "等待连接"}
          </p>
          {!configured ? <p className="form-error">需要先配置 Supabase 环境变量。</p> : null}
          {configured && !authenticated ? <p className="form-note">登录后可以查看个人额度。</p> : null}
        </SectionPanel>
      </div>
    </div>
  );
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}