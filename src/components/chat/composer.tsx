"use client";

import { Database, Globe2, ImagePlus, Send, Square, X } from "lucide-react";
import { useRef, useState } from "react";

import {
  PromptInput,
  PromptInputTextarea,
  PromptInputToolbar,
} from "@/components/ai-elements/prompt-input";
import type { PendingAttachment } from "./types";

export function Composer(props: {
  input: string;
  onInputChange(value: string): void;
  pendingAttachments: PendingAttachment[];
  onAddFiles(files: File[]): void;
  onRemoveAttachment(localId: string): void;
  onSend(): Promise<void>;
  onStop(): void;
  authenticated: boolean;
  configured: boolean;
  visionEnabled: boolean;
  useKnowledge: boolean;
  useWeb: boolean;
  onToggleKnowledge(): void;
  onToggleWeb(): void;
  busy: boolean;
}) {
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [dropActive, setDropActive] = useState(false);
  const attachmentsBusy = props.pendingAttachments.some(
    (attachment) => attachment.status === "uploading",
  );
  const failedAttachments = props.pendingAttachments.filter(
    (attachment) => attachment.status === "failed",
  );
  const canSend =
    props.authenticated &&
    props.input.trim().length > 0 &&
    !props.busy &&
    !attachmentsBusy;

  return (
    <div className="composer-shell">
      <PromptInput
        className={dropActive ? "composer-drop-active" : ""}
        onSubmit={(event) => {
          event.preventDefault();
          if (canSend) void props.onSend();
        }}
        onDragEnter={(event) => {
          event.preventDefault();
          if (props.visionEnabled) setDropActive(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setDropActive(false);
          }
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDropActive(false);
          if (props.visionEnabled) {
            props.onAddFiles([...event.dataTransfer.files]);
          }
        }}
        onPaste={(event) => {
          if (!props.visionEnabled) return;
          const files = [...event.clipboardData.files];
          if (files.some((file) => file.type.startsWith("image/"))) {
            event.preventDefault();
            props.onAddFiles(files);
          }
        }}
      >
        {props.pendingAttachments.length > 0 ? (
          <div className="attachment-strip">
            {props.pendingAttachments.map((attachment) => (
              <div
                className="attachment-preview"
                key={attachment.localId}
                title={attachment.error}
              >
                {/* Object URLs are local previews and cannot use next/image. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={attachment.previewUrl} alt={attachment.file.name} />
                <button
                  type="button"
                  onClick={() => props.onRemoveAttachment(attachment.localId)}
                  disabled={attachment.status === "uploading"}
                  aria-label={`移除 ${attachment.file.name}`}
                >
                  <X aria-hidden="true" size={13} />
                </button>
                <span data-status={attachment.status}>
                  {attachment.status === "uploading"
                    ? "分析中"
                    : attachment.status === "failed"
                      ? "失败"
                      : attachment.status === "ready"
                        ? "已就绪"
                        : "待上传"}
                </span>
              </div>
            ))}
          </div>
        ) : null}
        {failedAttachments.length > 0 ? (
          <p className="attachment-error" role="status">
            {failedAttachments
              .map(
                (attachment) =>
                  `${attachment.file.name}：${attachment.error ?? "图片分析失败"}`,
              )
              .join("；")}
            。再次发送时会重试。
          </p>
        ) : null}

        <PromptInputTextarea
          value={props.input}
          onChange={(event) => props.onInputChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={props.authenticated ? "向零雪AI提问..." : "手机号登录后开始对话"}
          disabled={!props.authenticated}
          rows={1}
        />

        {!props.configured ? (
          <p className="composer-local-note">
            本地测试模式：可直接发送。若未配置 DEEPSEEK_API_KEY，系统会返回 API 配置指引。
          </p>
        ) : null}

        <PromptInputToolbar>
          <div className="composer-tools">
            <button
              className={props.useKnowledge ? "toggle-pill active" : "toggle-pill"}
              type="button"
              onClick={props.onToggleKnowledge}
              aria-pressed={props.useKnowledge}
            >
              <Database aria-hidden="true" size={15} />
              知识库
            </button>
            <button
              className={props.useWeb ? "toggle-pill active" : "toggle-pill"}
              type="button"
              onClick={props.onToggleWeb}
              aria-pressed={props.useWeb}
            >
              <Globe2 aria-hidden="true" size={15} />
              联网
            </button>
            {props.visionEnabled ? (
              <>
                <button
                  className="icon-button attachment-button"
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  aria-label="添加图片"
                  title="添加图片"
                >
                  <ImagePlus aria-hidden="true" size={17} />
                </button>
                <input
                  ref={imageInputRef}
                  className="sr-only"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  onChange={(event) => {
                    props.onAddFiles([...(event.target.files ?? [])]);
                    event.target.value = "";
                  }}
                />
              </>
            ) : null}
          </div>

          {props.busy ? (
            <button
              className="send-button"
              type="button"
              onClick={props.onStop}
              aria-label="停止生成"
            >
              <Square aria-hidden="true" size={16} />
            </button>
          ) : (
            <button
              className="send-button"
              type="submit"
              disabled={!canSend}
              aria-label="发送消息"
            >
              <Send aria-hidden="true" size={17} />
            </button>
          )}
        </PromptInputToolbar>
      </PromptInput>
    </div>
  );
}
