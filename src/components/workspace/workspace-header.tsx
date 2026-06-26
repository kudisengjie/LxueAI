"use client";

import { Menu } from "lucide-react";

interface WorkspaceHeaderProps {
  title?: string;
  authenticated: boolean;
  userEmail?: string | null;
  onOpenNavigation?: () => void;
}

const DEFAULT_TITLE = "\u5bf9\u8bdd";
const OPEN_NAVIGATION_LABEL = "\u6253\u5f00\u5bfc\u822a";
const SIGNED_IN_LABEL = "\u5df2\u767b\u5f55";
const SIGNED_OUT_LABEL = "\u672a\u767b\u5f55";

export function WorkspaceHeader({
  title = DEFAULT_TITLE,
  authenticated,
  userEmail,
  onOpenNavigation,
}: WorkspaceHeaderProps) {
  return (
    <header className="workspace-header">
      <button
        className="workspace-header-menu"
        type="button"
        aria-label={OPEN_NAVIGATION_LABEL}
        onClick={onOpenNavigation}
      >
        <Menu aria-hidden="true" size={18} />
      </button>
      <div className="workspace-header-title">
        <span className="page-eyebrow">LxueAI Workspace</span>
        <strong>{title}</strong>
      </div>
      <div className="workspace-header-account">
        {authenticated ? (userEmail ?? SIGNED_IN_LABEL) : SIGNED_OUT_LABEL}
      </div>
    </header>
  );
}