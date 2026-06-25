import type { PendingAttachment } from "@/components/chat/types";
import type { WorkspaceDrawerId } from "./types";

export interface WorkspaceChatDraft {
  sessionId: string;
  input: string;
  useKnowledge: boolean;
  useWeb: boolean;
}

export interface WorkspaceState {
  sidebarOpen: boolean;
  drawer: WorkspaceDrawerId;
  activeSessionId: string | null;
  chatDraft: WorkspaceChatDraft | null;
  pendingAttachments: PendingAttachment[];
}

export const initialWorkspaceState: WorkspaceState = {
  sidebarOpen: false,
  drawer: null,
  activeSessionId: null,
  chatDraft: null,
  pendingAttachments: [],
};

export type WorkspaceAction =
  | { type: "toggle-sidebar" }
  | { type: "close-sidebar" }
  | { type: "open-drawer"; drawer: Exclude<WorkspaceDrawerId, null> }
  | { type: "close-drawer" }
  | { type: "select-session"; sessionId: string }
  | { type: "update-chat-draft"; draft: WorkspaceChatDraft }
  | { type: "clear-chat-draft"; sessionId: string }
  | { type: "set-pending-attachments"; attachments: PendingAttachment[] }
  | { type: "remove-pending-attachment"; localId: string };

export function workspaceReducer(
  state: WorkspaceState,
  action: WorkspaceAction,
): WorkspaceState {
  switch (action.type) {
    case "toggle-sidebar":
      return { ...state, sidebarOpen: !state.sidebarOpen };
    case "close-sidebar":
      return { ...state, sidebarOpen: false };
    case "open-drawer":
      return { ...state, drawer: action.drawer };
    case "close-drawer":
      return { ...state, drawer: null };
    case "select-session":
      return { ...state, activeSessionId: action.sessionId, sidebarOpen: false };
    case "update-chat-draft":
      return { ...state, chatDraft: action.draft };
    case "clear-chat-draft":
      return {
        ...state,
        chatDraft:
          state.chatDraft?.sessionId === action.sessionId
            ? null
            : state.chatDraft,
      };
    case "set-pending-attachments":
      return { ...state, pendingAttachments: action.attachments };
    case "remove-pending-attachment":
      return {
        ...state,
        pendingAttachments: state.pendingAttachments.filter(
          (attachment) => attachment.localId !== action.localId,
        ),
      };
    default:
      return assertNever(action);
  }
}

function assertNever(value: never): never {
  throw new Error(`Unhandled workspace action: ${JSON.stringify(value)}`);
}
