import { describe, expect, it } from "vitest";

import type { PendingAttachment } from "@/components/chat/types";
import {
  initialWorkspaceState,
  workspaceReducer,
} from "./workspace-reducer";

describe("workspaceReducer", () => {
  it("preserves chat draft and selected session while navigating", () => {
    const withDraft = workspaceReducer(initialWorkspaceState, {
      type: "update-chat-draft",
      draft: {
        sessionId: "s1",
        input: "未发送内容",
        useKnowledge: true,
        useWeb: false,
      },
    });

    const selected = workspaceReducer(withDraft, {
      type: "select-session",
      sessionId: "s1",
    });

    expect(selected.activeSessionId).toBe("s1");
    expect(selected.chatDraft?.input).toBe("未发送内容");
  });

  it("opens only one workspace drawer at a time", () => {
    const opened = workspaceReducer(initialWorkspaceState, {
      type: "open-drawer",
      drawer: "knowledge",
    });

    expect(opened.drawer).toBe("knowledge");

    const closed = workspaceReducer(opened, { type: "close-drawer" });

    expect(closed.drawer).toBeNull();
  });

  it("keeps pending attachments in memory until removed or sent", () => {
    const attachment: PendingAttachment = {
      localId: "local-1",
      file: new File(["hello"], "hello.txt", { type: "text/plain" }),
      previewUrl: "blob:preview",
      status: "queued",
    };

    const withAttachment = workspaceReducer(initialWorkspaceState, {
      type: "set-pending-attachments",
      attachments: [attachment],
    });

    expect(withAttachment.pendingAttachments).toHaveLength(1);

    const removed = workspaceReducer(withAttachment, {
      type: "remove-pending-attachment",
      localId: "local-1",
    });

    expect(removed.pendingAttachments).toEqual([]);
  });

  it("clears a draft only for the matching session and leaves other drafts untouched", () => {
    const withDraft = workspaceReducer(initialWorkspaceState, {
      type: "update-chat-draft",
      draft: {
        sessionId: "s2",
        input: "keep me",
        useKnowledge: false,
        useWeb: true,
      },
    });

    const unmatchedClear = workspaceReducer(withDraft, {
      type: "clear-chat-draft",
      sessionId: "s1",
    });

    expect(unmatchedClear.chatDraft?.sessionId).toBe("s2");
    expect(unmatchedClear.chatDraft?.input).toBe("keep me");

    const matchedClear = workspaceReducer(unmatchedClear, {
      type: "clear-chat-draft",
      sessionId: "s2",
    });

    expect(matchedClear.chatDraft).toBeNull();
  });

  it("toggles and closes sidebar state", () => {
    const opened = workspaceReducer(initialWorkspaceState, {
      type: "toggle-sidebar",
    });

    expect(opened.sidebarOpen).toBe(true);

    const toggledClosed = workspaceReducer(opened, {
      type: "toggle-sidebar",
    });

    expect(toggledClosed.sidebarOpen).toBe(false);

    const closed = workspaceReducer(
      { ...initialWorkspaceState, sidebarOpen: true },
      { type: "close-sidebar" },
    );

    expect(closed.sidebarOpen).toBe(false);
  });
});
