"use client";

import type { ReactNode } from "react";

import type { SessionSummary } from "@/components/chat/types";
import type { WorkspaceNavigationItem } from "./types";
import { WorkspaceHeader } from "./workspace-header";
import { WorkspaceSidebar } from "./workspace-sidebar";
import { useWorkspaceState, WorkspaceStateProvider } from "./workspace-state";

type ShellNavigationItem = Omit<WorkspaceNavigationItem, "icon">;

interface WorkspaceShellProps {
  navigation: ShellNavigationItem[];
  sessions: SessionSummary[];
  authenticated: boolean;
  userEmail?: string | null;
  children: ReactNode;
}

const CLOSE_NAVIGATION_LABEL = "\u5173\u95ed\u5bfc\u822a";

export function WorkspaceShell(props: WorkspaceShellProps) {
  return (
    <WorkspaceStateProvider>
      <WorkspaceShellContent {...props} />
    </WorkspaceStateProvider>
  );
}

function WorkspaceShellContent({
  navigation,
  sessions,
  authenticated,
  userEmail,
  children,
}: WorkspaceShellProps) {
  const { state, dispatch } = useWorkspaceState();
  const closeNavigation = () => dispatch({ type: "close-sidebar" });

  return (
    <div className="workspace-shell">
      <WorkspaceSidebar
        navigation={navigation}
        sessions={sessions}
        authenticated={authenticated}
        userEmail={userEmail}
        mobileOpen={state.sidebarOpen}
        onNavigate={closeNavigation}
      />
      {state.sidebarOpen ? (
        <button
          className="workspace-sidebar-backdrop"
          type="button"
          aria-label={CLOSE_NAVIGATION_LABEL}
          onClick={closeNavigation}
        />
      ) : null}
      <div className="workspace-content">
        <WorkspaceHeader
          authenticated={authenticated}
          userEmail={userEmail}
          onOpenNavigation={() => dispatch({ type: "toggle-sidebar" })}
        />
        <main className="workspace-main">{children}</main>
      </div>
    </div>
  );
}