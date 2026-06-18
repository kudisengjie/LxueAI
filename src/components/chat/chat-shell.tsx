"use client";

import { DefaultChatTransport, type UIMessage } from "ai";
import { useChat } from "@ai-sdk/react";
import {
  Bot,
  Database,
  History,
  Loader2,
  LogOut,
  Menu,
  PanelRight,
  Plus,
  Search,
  Send,
  Settings,
  Snowflake,
  Square,
  Upload,
  Wrench,
} from "lucide-react";
import Image from "next/image";
import { useMemo, useRef, useState } from "react";
import { signOut } from "@/app/auth/actions";
import { Conversation } from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputTextarea, PromptInputToolbar } from "@/components/ai-elements/prompt-input";
import { ToolCall } from "@/components/ai-elements/tool";
import { LoginForm } from "@/components/auth/login-form";
import type { UsageSnapshot } from "@/lib/usage/repository";

interface SessionSummary {
  id: string;
  title: string;
  model: string;
  pinned: boolean;
  updated_at: string;
}

interface ChatShellProps {
  userEmail?: string | null;
  isConfigured: boolean;
  initialSessions: SessionSummary[];
  usage?: UsageSnapshot | null;
}

const models = [
  { id: "deepseek-v4-flash", label: "Flash" },
  { id: "deepseek-v4-pro", label: "Pro" },
];

export function ChatShell({ userEmail, isConfigured, initialSessions, usage }: ChatShellProps) {
  const [sessionId, setSessionId] = useState(() => initialSessions[0]?.id ?? crypto.randomUUID());
  const [input, setInput] = useState("");
  const [model, setModel] = useState(models[0].id);
  const [useKnowledge, setUseKnowledge] = useState(true);
  const [sessions, setSessions] = useState(initialSessions);
  const [rightPanel, setRightPanel] = useState<"knowledge" | "tools" | "settings">("knowledge");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [uploadState, setUploadState] = useState<"idle" | "uploading" | "done" | "error">("idle");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const authenticated = Boolean(userEmail);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        prepareSendMessagesRequest({ messages }) {
          return {
            body: {
              messages,
              sessionId,
              model,
              useKnowledge,
            },
            credentials: "same-origin",
          };
        },
      }),
    [model, sessionId, useKnowledge],
  );

  const { messages, sendMessage, setMessages, status, stop, error } = useChat({
    id: sessionId,
    transport,
  });

  const busy = status === "streaming" || status === "submitted";
  const canSend = authenticated && isConfigured && input.trim().length > 0 && !busy;

  function startNewChat() {
    const nextId = crypto.randomUUID();
    setSessionId(nextId);
    setMessages([]);
    setInput("");
  }

  async function loadSession(id: string) {
    setSessionId(id);
    setMobileNavOpen(false);
    const response = await fetch(`/api/chat/sessions/${id}`);
    if (!response.ok) {
      return;
    }
    const data = (await response.json()) as { messages: UIMessage[] };
    setMessages(data.messages);
  }

  async function submitMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSend) {
      return;
    }

    const text = input.trim();
    setInput("");
    if (!sessions.some((session) => session.id === sessionId)) {
      setSessions((current) => [
        {
          id: sessionId,
          title: text.length > 22 ? `${text.slice(0, 22)}...` : text,
          model,
          pinned: false,
          updated_at: new Date().toISOString(),
        },
        ...current,
      ]);
    }
    await sendMessage({ text });
  }

  async function uploadKnowledge(file: File) {
    if (!authenticated) return;

    setUploadState("uploading");
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch("/api/knowledge/upload", {
      method: "POST",
      body: formData,
    });
    setUploadState(response.ok ? "done" : "error");
  }

  return (
    <main className="workspace">
      <aside className={`history-panel ${mobileNavOpen ? "is-open" : ""}`}>
        <div className="brand-block">
          <Image src="/lxue-crystal.svg" alt="" className="brand-crystal" width={42} height={42} priority />
          <div>
            <strong>零雪AI</strong>
            <span>DeepSeek Workspace</span>
          </div>
        </div>
        <button className="new-chat-button" type="button" onClick={startNewChat}>
          <Plus aria-hidden="true" size={17} />
          新建对话
        </button>
        <div className="history-title">
          <History aria-hidden="true" size={16} />
          历史记录
        </div>
        <div className="session-list">
          {sessions.map((session) => (
            <button
              className={session.id === sessionId ? "session-item active" : "session-item"}
              key={session.id}
              type="button"
              onClick={() => loadSession(session.id)}
            >
              <span>{session.title}</span>
              <small>{session.model.includes("pro") ? "Pro" : "Flash"}</small>
            </button>
          ))}
          {sessions.length === 0 ? <p className="empty-copy">暂无历史</p> : null}
        </div>
        {authenticated ? (
          <form action={signOut}>
            <button className="ghost-button full" type="submit">
              <LogOut aria-hidden="true" size={16} />
              退出登录
            </button>
          </form>
        ) : null}
      </aside>

      <section className="chat-panel">
        <header className="topbar">
          <button className="icon-button mobile-only" type="button" onClick={() => setMobileNavOpen((open) => !open)} aria-label="打开历史">
            <Menu aria-hidden="true" size={19} />
          </button>
          <div className="topbar-title">
            <Snowflake aria-hidden="true" size={18} />
            <span>零雪AI 对话</span>
          </div>
          <div className="model-switch" aria-label="选择模型">
            {models.map((item) => (
              <button className={model === item.id ? "active" : ""} key={item.id} type="button" onClick={() => setModel(item.id)}>
                {item.label}
              </button>
            ))}
          </div>
          <button className="icon-button" type="button" onClick={() => setRightPanel("settings")} aria-label="打开设置">
            <PanelRight aria-hidden="true" size={18} />
          </button>
        </header>

        <Conversation>
          {messages.length === 0 ? (
            <div className="empty-state">
              <Bot aria-hidden="true" size={28} />
              <h1>零雪AI</h1>
              <p>{authenticated ? "开始一段清冷、准确的对话。" : "请先使用邮箱登录。"}</p>
            </div>
          ) : (
            messages.map((message) => (
              <Message key={message.id} data-role={message.role}>
                <div className="message-avatar">{message.role === "user" ? "你" : "雪"}</div>
                <MessageContent>
                  {message.parts.map((part, index) => {
                    if (part.type === "text") {
                      return <MessageResponse content={part.text} key={`${message.id}-${index}`} />;
                    }

                    if (part.type.startsWith("tool-")) {
                      return (
                        <ToolCall key={`${message.id}-${index}`}>
                          <Wrench aria-hidden="true" size={14} />
                          <span>{part.type.replace("tool-", "")}</span>
                        </ToolCall>
                      );
                    }

                    return null;
                  })}
                </MessageContent>
              </Message>
            ))
          )}
          {busy ? (
            <div className="streaming-line">
              <Loader2 aria-hidden="true" size={16} className="spin" />
              正在生成
            </div>
          ) : null}
          {error ? <p className="form-error">{error.message}</p> : null}
        </Conversation>

        <PromptInput onSubmit={submitMessage}>
          <PromptInputTextarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder={authenticated ? "向零雪AI提问..." : "登录后开始对话"}
            disabled={!authenticated || !isConfigured}
            rows={1}
          />
          <PromptInputToolbar>
            <button className={useKnowledge ? "toggle-pill active" : "toggle-pill"} type="button" onClick={() => setUseKnowledge((value) => !value)}>
              <Database aria-hidden="true" size={15} />
              知识库
            </button>
            {busy ? (
              <button className="send-button" type="button" onClick={stop} aria-label="停止生成">
                <Square aria-hidden="true" size={16} />
              </button>
            ) : (
              <button className="send-button" type="submit" disabled={!canSend} aria-label="发送消息">
                <Send aria-hidden="true" size={17} />
              </button>
            )}
          </PromptInputToolbar>
        </PromptInput>
      </section>

      <aside className="side-panel">
        <div className="panel-tabs">
          <button className={rightPanel === "knowledge" ? "active" : ""} type="button" onClick={() => setRightPanel("knowledge")} aria-label="知识库">
            <Database aria-hidden="true" size={17} />
          </button>
          <button className={rightPanel === "tools" ? "active" : ""} type="button" onClick={() => setRightPanel("tools")} aria-label="工具">
            <Wrench aria-hidden="true" size={17} />
          </button>
          <button className={rightPanel === "settings" ? "active" : ""} type="button" onClick={() => setRightPanel("settings")} aria-label="设置">
            <Settings aria-hidden="true" size={17} />
          </button>
        </div>

        {rightPanel === "knowledge" ? (
          <section className="panel-section">
            <h2>知识库</h2>
            <button className="upload-button" type="button" onClick={() => fileInputRef.current?.click()} disabled={!authenticated || uploadState === "uploading"}>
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
                if (file) void uploadKnowledge(file);
              }}
            />
            <p className="panel-metric">
              {usage ? `${formatBytes(usage.storageBytesUsed)} / ${formatBytes(usage.quota.storageBytes)}` : "等待连接"}
            </p>
            <p className={uploadState === "error" ? "form-error" : "form-note"}>{uploadState === "done" ? "文档已入库" : uploadState === "error" ? "上传失败" : ""}</p>
          </section>
        ) : null}

        {rightPanel === "tools" ? (
          <section className="panel-section">
            <h2>MCP 工具</h2>
            <div className="tool-grid">
              <span><Search size={15} /> 知识库检索</span>
              <span><Wrench size={15} /> 安全计算</span>
              <span><Snowflake size={15} /> 当前时间</span>
              <span><Database size={15} /> 文档摘要</span>
            </div>
          </section>
        ) : null}

        {rightPanel === "settings" ? (
          <section className="panel-section">
            <h2>设置</h2>
            {authenticated ? <p className="panel-metric">{userEmail}</p> : <LoginForm />}
            <div className="quota-strip">
              <span>今日消息</span>
              <strong>{usage ? `${usage.dailyMessagesRemaining}/${usage.quota.dailyMessages}` : "--"}</strong>
            </div>
            {!isConfigured ? <p className="form-error">需要配置 Supabase 环境变量。</p> : null}
          </section>
        ) : null}
      </aside>
    </main>
  );
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
