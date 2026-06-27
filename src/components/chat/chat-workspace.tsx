"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useEffect, useMemo, useRef, useState } from "react";

import { KnowledgeDrawer } from "@/components/workspace/knowledge-drawer";
import { SessionDrawer } from "@/components/workspace/session-drawer";
import { ToolsDrawer } from "@/components/workspace/tools-drawer";
import { useWorkspaceState } from "@/components/workspace/workspace-state";
import { appendImageFiles } from "./attachment-queue";
import { ChatHeader } from "./chat-header";
import { buildChatRequestBody, type ChatRequestBody } from "./chat-request-body";
import { Composer } from "./composer";
import { MessageList } from "./message-list";
import type { AvailableChatModel, ChatMode, ChatWorkspaceProps, PendingAttachment } from "./types";

function modeFromModel(model?: string | null): ChatMode {
  return model?.includes("pro") ? "thinking" : "fast";
}

function getModelDisplayName(models: AvailableChatModel[], modelId: string) {
  return models.find((model) => model.id === modelId)?.displayName ?? modelId;
}

function getSelectedModel(models: AvailableChatModel[], modelId: string) {
  return models.find((model) => model.id === modelId) ?? models[0];
}

export function ChatWorkspace({
  userEmail,
  isConfigured,
  availableModels,
  defaultModelId,
  initialSessionId,
  initialSessions,
  usage,
}: ChatWorkspaceProps) {
  const { state, dispatch } = useWorkspaceState();
  const authenticated = Boolean(userEmail);
  const selectedInitialSession = initialSessionId
    ? initialSessions.find((session) => session.id === initialSessionId)
    : undefined;
  const fallbackModelId =
    selectedInitialSession?.providerModelId ??
    defaultModelId ??
    availableModels[0]?.id ??
    "deepseek-v4-flash";
  const [sessionId, setSessionId] = useState(
    () => selectedInitialSession?.id ?? crypto.randomUUID(),
  );
  const [selectedModelId, setSelectedModelId] = useState(fallbackModelId);
  const [input, setInput] = useState(() =>
    state.chatDraft?.sessionId === sessionId ? state.chatDraft.input : "",
  );
  const [useKnowledge, setUseKnowledge] = useState(() =>
    state.chatDraft?.sessionId === sessionId
      ? state.chatDraft.useKnowledge
      : isConfigured,
  );
  const [useWeb, setUseWeb] = useState(() =>
    state.chatDraft?.sessionId === sessionId ? state.chatDraft.useWeb : false,
  );
  const [sessions, setSessions] = useState(initialSessions);
  const pendingAttachments = state.pendingAttachments;
  const pendingRef = useRef<PendingAttachment[]>(pendingAttachments);
  const lastRequestBodyRef = useRef<ChatRequestBody | null>(null);
  const sessionLoadRef = useRef(0);
  const initialLoadRef = useRef<string | null>(null);
  const [uploadState, setUploadState] = useState<"idle" | "uploading" | "done" | "error">("idle");

  useEffect(() => {
    pendingRef.current = pendingAttachments;
  }, [pendingAttachments]);

  useEffect(() => {
    dispatch({
      type: "update-chat-draft",
      draft: { sessionId, input, useKnowledge, useWeb },
    });
  }, [dispatch, input, sessionId, useKnowledge, useWeb]);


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

  const { messages, sendMessage, setMessages, status, stop, error, regenerate } =
    useChat({
      id: sessionId,
      transport,
    });

  const busy = status === "streaming" || status === "submitted";
  const selectedModel = getSelectedModel(availableModels, selectedModelId);
  const mode = modeFromModel(selectedModel?.displayName ?? selectedModelId);
  const visionEnabled = Boolean(selectedModel?.capabilities.includes("vision"));

  async function changeModel(modelId: string) {
    setSelectedModelId(modelId);
    setSessions((current) =>
      current.map((session) =>
        session.id === sessionId
          ? {
              ...session,
              providerModelId: modelId,
              modelDisplayName: getModelDisplayName(availableModels, modelId),
            }
          : session,
      ),
    );

    if (sessions.some((session) => session.id === sessionId)) {
      await fetch(`/api/chat/sessions/${sessionId}/model`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ providerModelId: modelId }),
      }).catch(() => undefined);
    }
  }
  function setPendingAttachments(attachments: PendingAttachment[]) {
    dispatch({ type: "set-pending-attachments", attachments });
  }

  function clearAttachments() {
    for (const attachment of pendingRef.current) {
      URL.revokeObjectURL(attachment.previewUrl);
    }
    setPendingAttachments([]);
  }


  useEffect(() => {
    if (!initialSessionId || initialLoadRef.current === initialSessionId) return;

    const sessionToLoad = initialSessionId;
    initialLoadRef.current = sessionToLoad;
    const loadId = ++sessionLoadRef.current;

    async function loadInitialSession() {
      const response = await fetch(`/api/chat/sessions/${sessionToLoad}`);

      if (!response.ok || loadId !== sessionLoadRef.current) return;

      const data = (await response.json()) as { messages: UIMessage[] };
      const session = sessions.find((item) => item.id === initialSessionId);

      for (const attachment of pendingRef.current) {
        URL.revokeObjectURL(attachment.previewUrl);
      }

      dispatch({ type: "set-pending-attachments", attachments: [] });
      lastRequestBodyRef.current = null;
      setSessionId(sessionToLoad);
      setSelectedModelId(session?.providerModelId ?? defaultModelId ?? availableModels[0]?.id ?? "deepseek-v4-flash");
      setMessages(data.messages);
      dispatch({ type: "select-session", sessionId: sessionToLoad });
    }

    void loadInitialSession();
  }, [availableModels, defaultModelId, dispatch, initialSessionId, sessions, setMessages]);
  function addFiles(files: File[]) {
    const current = pendingRef.current;
    const currentFiles = current.map((attachment) => attachment.file);
    const nextFiles = appendImageFiles(currentFiles, files, 4);
    const additions = nextFiles.slice(currentFiles.length).map((file) => ({
      localId: crypto.randomUUID(),
      file,
      previewUrl: URL.createObjectURL(file),
      status: "queued" as const,
    }));

    setPendingAttachments([...current, ...additions]);
  }

  async function removeAttachment(localId: string) {
    const attachment = pendingRef.current.find((item) => item.localId === localId);

    if (!attachment) return;

    if (attachment.attachmentId) {
      await fetch(`/api/attachments/images/${attachment.attachmentId}`, {
        method: "DELETE",
      }).catch(() => undefined);
    }

    URL.revokeObjectURL(attachment.previewUrl);
    setPendingAttachments(pendingRef.current.filter((item) => item.localId !== localId));
  }

  function updateAttachment(localId: string, patch: Partial<PendingAttachment>) {
    setPendingAttachments(
      pendingRef.current.map((attachment) =>
        attachment.localId === localId ? { ...attachment, ...patch } : attachment,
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

      updateAttachment(attachment.localId, { status: "uploading", error: undefined });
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
        const message = result.error ?? "鍥剧墖鍒嗘瀽澶辫触";
        updateAttachment(attachment.localId, { status: "failed", error: message });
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

      if (!sessions.some((session) => session.id === sessionId)) {
        setSessions((current) => [
          {
            id: sessionId,
            title: text.length > 22 ? `${text.slice(0, 22)}...` : text,
            providerModelId: selectedModelId,
            modelDisplayName: getModelDisplayName(availableModels, selectedModelId),
            pinned: false,
            updatedAt: new Date().toISOString(),
          },
          ...current,
        ]);
      }

      const requestBody = buildChatRequestBody({
        sessionId,
        providerModelId: selectedModelId,
        mode,
        attachmentIds,
        useKnowledge,
        useWeb,
      });
      lastRequestBodyRef.current = requestBody;

      await sendMessage({ text }, { body: requestBody });
      setInput("");
      dispatch({ type: "clear-chat-draft", sessionId });
      clearAttachments();
    } catch {
      // Per-attachment errors remain visible in the composer for retry/removal.
    }
  }

  async function uploadKnowledge(file: File) {
    if (!authenticated || !isConfigured) {
      setUploadState("error");
      return;
    }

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
    <section className="chat-workspace">
      <ChatHeader
        selectedModelId={selectedModelId}
        models={availableModels}
        onModelChange={(modelId) => void changeModel(modelId)}
        onOpenKnowledge={() => dispatch({ type: "open-drawer", drawer: "knowledge" })}
        onOpenTools={() => dispatch({ type: "open-drawer", drawer: "tools" })}
        onOpenSession={() => dispatch({ type: "open-drawer", drawer: "session" })}
        onOpenNavigation={() => dispatch({ type: "toggle-sidebar" })}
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
                providerModelId: selectedModelId,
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
      <KnowledgeDrawer
        open={state.drawer === "knowledge"}
        authenticated={authenticated}
        uploadState={uploadState}
        usage={usage}
        onClose={() => dispatch({ type: "close-drawer" })}
        onUploadKnowledge={uploadKnowledge}
      />
      <ToolsDrawer
        open={state.drawer === "tools"}
        visionEnabled={visionEnabled}
        webEnabled={useWeb}
        knowledgeEnabled={useKnowledge}
        onClose={() => dispatch({ type: "close-drawer" })}
      />
      <SessionDrawer
        open={state.drawer === "session"}
        modelName={selectedModel?.displayName ?? selectedModelId}
        credentialSource={selectedModel?.source ?? "platform"}
        usage={usage}
        fallbackActive={false}
        onClose={() => dispatch({ type: "close-drawer" })}
      />
    </section>
  );
}




