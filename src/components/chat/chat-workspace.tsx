"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useEffect, useMemo, useRef, useState } from "react";

import { appendImageFiles } from "./attachment-queue";
import { ChatHeader } from "./chat-header";
import {
  buildChatRequestBody,
  type ChatRequestBody,
} from "./chat-request-body";
import { Composer } from "./composer";
import { HistorySidebar } from "./history-sidebar";
import { MessageList } from "./message-list";
import type {
  ChatMode,
  ChatWorkspaceProps,
  PendingAttachment,
  WorkspacePanelTab,
} from "./types";
import { WorkspacePanel } from "./workspace-panel";
import { getInitialWorkspacePanelTab } from "./workspace-state";


function modelIdFromMode(mode: ChatMode) {
  return mode === "thinking" ? "deepseek-v4-pro" : "deepseek-v4-flash";
}

function modelDisplayNameFromId(modelId: string) {
  return modelId === "deepseek-v4-pro"
    ? "DeepSeek V4 Pro"
    : modelId === "deepseek-v4-flash"
      ? "DeepSeek V4 Flash"
      : modelId;
}
function modeFromModel(model?: string | null): ChatMode {
  return model?.includes("pro") ? "thinking" : "fast";
}

export function ChatWorkspace({
  userEmail,
  isConfigured,
  visionEnabled,
  initialSessions,
  usage,
}: ChatWorkspaceProps) {
  const initialSession = initialSessions[0];
  const authenticated = Boolean(userEmail);
  const [sessionId, setSessionId] = useState(
    () => initialSession?.id ?? crypto.randomUUID(),
  );
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<ChatMode>(() =>
    modeFromModel(initialSession?.providerModelId),
  );
  const [useKnowledge, setUseKnowledge] = useState(true);
  const [useWeb, setUseWeb] = useState(false);
  const [sessions, setSessions] = useState(initialSessions);
  const [rightPanel, setRightPanel] = useState<WorkspacePanelTab>(() =>
    getInitialWorkspacePanelTab(authenticated),
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<
    PendingAttachment[]
  >([]);
  const pendingRef = useRef<PendingAttachment[]>([]);
  const lastRequestBodyRef = useRef<ChatRequestBody | null>(null);
  const sessionLoadRef = useRef(0);
  const [uploadState, setUploadState] = useState<
    "idle" | "uploading" | "done" | "error"
  >("idle");
  useEffect(() => {
    pendingRef.current = pendingAttachments;
  }, [pendingAttachments]);

  useEffect(
    () => () => {
      for (const attachment of pendingRef.current) {
        URL.revokeObjectURL(attachment.previewUrl);
      }
    },
    [],
  );

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        credentials: "same-origin",
        prepareSendMessagesRequest({ messages, body }) {
          return {
            body: {
              messages,
              ...body,
            },
            credentials: "same-origin",
          };
        },
      }),
    [],
  );

  const {
    messages,
    sendMessage,
    setMessages,
    status,
    stop,
    error,
    regenerate,
  } =
    useChat({
      id: sessionId,
      transport,
    });

  const busy = status === "streaming" || status === "submitted";

  function clearAttachments() {
    setPendingAttachments((current) => {
      for (const attachment of current) {
        URL.revokeObjectURL(attachment.previewUrl);
      }
      return [];
    });
  }

  function startNewChat() {
    clearAttachments();
    sessionLoadRef.current += 1;
    lastRequestBodyRef.current = null;
    const nextId = crypto.randomUUID();
    setSessionId(nextId);
    setMode("fast");
    setMessages([]);
    setInput("");
    setMobileNavOpen(false);
  }

  async function loadSession(id: string) {
    const loadId = ++sessionLoadRef.current;
    const response = await fetch(`/api/chat/sessions/${id}`);

    if (!response.ok || loadId !== sessionLoadRef.current) return;

    const data = (await response.json()) as { messages: UIMessage[] };
    clearAttachments();
    lastRequestBodyRef.current = null;
    setSessionId(id);
    setMode(
      modeFromModel(sessions.find((session) => session.id === id)?.providerModelId),
    );
    setMobileNavOpen(false);
    setMessages(data.messages);
  }

  function addFiles(files: File[]) {
    setPendingAttachments((current) => {
      const currentFiles = current.map((attachment) => attachment.file);
      const nextFiles = appendImageFiles(currentFiles, files, 4);
      const additions = nextFiles.slice(currentFiles.length).map((file) => ({
        localId: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
        status: "queued" as const,
      }));

      return [...current, ...additions];
    });
  }

  async function removeAttachment(localId: string) {
    const attachment = pendingRef.current.find(
      (item) => item.localId === localId,
    );

    if (!attachment) return;

    if (attachment.attachmentId) {
      await fetch(`/api/attachments/images/${attachment.attachmentId}`, {
        method: "DELETE",
      }).catch(() => undefined);
    }

    URL.revokeObjectURL(attachment.previewUrl);
    setPendingAttachments((current) =>
      current.filter((item) => item.localId !== localId),
    );
  }

  function updateAttachment(
    localId: string,
    patch: Partial<PendingAttachment>,
  ) {
    setPendingAttachments((current) =>
      current.map((attachment) =>
        attachment.localId === localId
          ? { ...attachment, ...patch }
          : attachment,
      ),
    );
  }

  async function uploadQueuedAttachments() {
    const attachmentIds: string[] = [];

    for (const attachment of pendingRef.current) {
      if (attachment.status === "ready" && attachment.attachmentId) {
        attachmentIds.push(attachment.attachmentId);
        continue;
      }

      updateAttachment(attachment.localId, {
        status: "uploading",
        error: undefined,
      });
      const formData = new FormData();
      formData.append("sessionId", sessionId);
      formData.append("image", attachment.file);
      const response = await fetch("/api/attachments/images", {
        method: "POST",
        body: formData,
      });
      const result = (await response.json().catch(() => ({}))) as {
        attachmentId?: string;
        error?: string;
      };

      if (!response.ok || !result.attachmentId) {
        const message = result.error ?? "图片分析失败";
        updateAttachment(attachment.localId, {
          status: "failed",
          error: message,
        });
        throw new Error(message);
      }

      attachmentIds.push(result.attachmentId);
      updateAttachment(attachment.localId, {
        status: "ready",
        attachmentId: result.attachmentId,
      });
    }

    return attachmentIds;
  }

  async function submitMessage() {
    const text = input.trim();
    if (!text || busy) return;

    try {
      const attachmentIds = await uploadQueuedAttachments();
      setInput("");

      if (!sessions.some((session) => session.id === sessionId)) {
        setSessions((current) => [
          {
            id: sessionId,
            title: text.length > 22 ? `${text.slice(0, 22)}...` : text,
            providerModelId: modelIdFromMode(mode),
            modelDisplayName: modelDisplayNameFromId(modelIdFromMode(mode)),
            pinned: false,
            updatedAt: new Date().toISOString(),
          },
          ...current,
        ]);
      }

      const requestBody = buildChatRequestBody({
        sessionId,
        mode,
        attachmentIds,
        useKnowledge,
        useWeb,
      });
      lastRequestBodyRef.current = requestBody;

      await sendMessage(
        { text },
        {
          body: requestBody,
        },
      );
      clearAttachments();
    } catch {
      // Per-attachment errors remain visible in the composer for retry/removal.
    }
  }

  async function uploadKnowledge(file: File) {
    if (!authenticated) return;

    setUploadState("uploading");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/knowledge/upload", {
        method: "POST",
        body: formData,
      });
      setUploadState(response.ok ? "done" : "error");
    } catch {
      setUploadState("error");
    }
  }

  return (
    <main className="workspace">
      {mobileNavOpen || mobilePanelOpen ? (
        <button
          className="drawer-backdrop"
          type="button"
          aria-label="关闭打开的面板"
          onClick={() => {
            setMobileNavOpen(false);
            setMobilePanelOpen(false);
          }}
        />
      ) : null}
      <HistorySidebar
        sessions={sessions}
        activeSessionId={sessionId}
        mobileOpen={mobileNavOpen}
        authenticated={authenticated}
        onNewChat={startNewChat}
        onSelectSession={(id) => void loadSession(id)}
      />

      <section className="chat-panel">
        <ChatHeader
          mode={mode}
          onModeChange={setMode}
          onOpenHistory={() => setMobileNavOpen((open) => !open)}
          onOpenSettings={() => {
            setRightPanel("settings");
            setMobilePanelOpen(true);
          }}
        />
        <MessageList
          messages={messages}
          busy={busy}
          authenticated={authenticated}
          error={error}
          onRetry={() =>
            void regenerate({
              body:
                lastRequestBodyRef.current ??
                buildChatRequestBody({
                  sessionId,
                  mode,
                  attachmentIds: [],
                  useKnowledge,
                  useWeb,
                }),
            })
          }
        />
        <Composer
          input={input}
          onInputChange={setInput}
          pendingAttachments={pendingAttachments}
          onAddFiles={addFiles}
          onRemoveAttachment={(id) => void removeAttachment(id)}
          onSend={submitMessage}
          onStop={stop}
          authenticated={authenticated}
          configured={isConfigured}
          visionEnabled={visionEnabled}
          useKnowledge={useKnowledge}
          useWeb={useWeb}
          onToggleKnowledge={() => setUseKnowledge((value) => !value)}
          onToggleWeb={() => setUseWeb((value) => !value)}
          busy={busy}
        />
      </section>

      <WorkspacePanel
        activeTab={rightPanel}
        onTabChange={setRightPanel}
        mobileOpen={mobilePanelOpen}
        onClose={() => setMobilePanelOpen(false)}
        authenticated={authenticated}
        userEmail={userEmail}
        configured={isConfigured}
        visionEnabled={visionEnabled}
        usage={usage}
        uploadState={uploadState}
        onUploadKnowledge={uploadKnowledge}
      />
    </main>
  );
}
