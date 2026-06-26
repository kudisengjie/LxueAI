"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from "react";
import type { Dispatch, ReactNode } from "react";

import {
  initialWorkspaceState,
  workspaceReducer,
} from "./workspace-reducer";
import type { WorkspaceAction, WorkspaceState } from "./workspace-reducer";

interface WorkspaceStateContextValue {
  state: WorkspaceState;
  dispatch: Dispatch<WorkspaceAction>;
}

const WorkspaceStateContext =
  createContext<WorkspaceStateContextValue | null>(null);

interface WorkspaceStateProviderProps {
  children: ReactNode;
}

export function WorkspaceStateProvider({
  children,
}: WorkspaceStateProviderProps) {
  const [state, dispatch] = useReducer(
    workspaceReducer,
    initialWorkspaceState,
  );
  const activePreviewUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const { nextPreviewUrls, revokedPreviewUrls } = getRevokedPreviewUrls(
      activePreviewUrlsRef.current,
      state.pendingAttachments,
    );

    for (const previewUrl of revokedPreviewUrls) {
      revokeObjectUrl(previewUrl);
    }

    activePreviewUrlsRef.current = nextPreviewUrls;
  }, [state.pendingAttachments]);

  useEffect(() => {
    return () => {
      for (const previewUrl of activePreviewUrlsRef.current) {
        revokeObjectUrl(previewUrl);
      }

      activePreviewUrlsRef.current.clear();
    };
  }, []);

  const value = useMemo(
    () => ({
      state,
      dispatch,
    }),
    [state],
  );

  return (
    <WorkspaceStateContext.Provider value={value}>
      {children}
    </WorkspaceStateContext.Provider>
  );
}

export function useWorkspaceState() {
  const context = useContext(WorkspaceStateContext);

  if (!context) {
    throw new Error(
      "useWorkspaceState must be used within a WorkspaceStateProvider.",
    );
  }

  return context;
}

export function getRevokedPreviewUrls(
  currentPreviewUrls: ReadonlySet<string>,
  attachments: ReadonlyArray<{ previewUrl: string }>,
) {
  const nextPreviewUrls = new Set(
    attachments
      .map((attachment) => attachment.previewUrl)
      .filter(isObjectUrl),
  );
  const revokedPreviewUrls = [...currentPreviewUrls].filter(
    (previewUrl) =>
      isObjectUrl(previewUrl) && !nextPreviewUrls.has(previewUrl),
  );

  return { nextPreviewUrls, revokedPreviewUrls };
}

function isObjectUrl(previewUrl: string) {
  return previewUrl.startsWith("blob:");
}

function revokeObjectUrl(previewUrl: string) {
  if (typeof URL.revokeObjectURL === "function") {
    URL.revokeObjectURL(previewUrl);
  }
}
