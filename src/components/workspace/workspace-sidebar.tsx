"use client";

import {
  Bot,
  Image,
  Library,
  LogOut,
  Plus,
  Settings2,
  Shield,
  UserRound,
  Video,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "next";
import ImageAsset from "next/image";
import Link from "next/link";

import { signOut } from "@/app/auth/actions";
import type { SessionSummary } from "@/components/chat/types";
import { cn } from "@/lib/utils";
import type { WorkspaceNavigationItem, WorkspacePageId } from "./types";

type WorkspaceSidebarNavigationItem = Omit<
  WorkspaceNavigationItem,
  "icon"
> & {
  icon?: LucideIcon;
};

interface WorkspaceSidebarProps {
  navigation: WorkspaceSidebarNavigationItem[];
  sessions: SessionSummary[];
  authenticated: boolean;
  userEmail?: string | null;
  mobileOpen?: boolean;
  onNavigate?: () => void;
}

const ICONS_BY_PAGE: Record<WorkspacePageId, LucideIcon> = {
  chat: Bot,
  "image-generation": Image,
  "video-generation": Video,
  knowledge: Library,
  models: Settings2,
  admin: Shield,
  account: UserRound,
};

const BRAND_NAME = "\u96f6\u96eaAI";
const SIDEBAR_LABEL = "\u5de5\u4f5c\u53f0\u5bfc\u822a";
const NEW_CHAT_LABEL = "\u65b0\u5efa\u5bf9\u8bdd";
const PRIMARY_NAV_LABEL = "\u4e3b\u8981\u5bfc\u822a";
const RECENT_SESSIONS_LABEL = "\u6700\u8fd1\u4f1a\u8bdd";
const EMPTY_SESSIONS_LABEL = "\u6682\u65e0\u5386\u53f2\u4f1a\u8bdd";
const SETTINGS_NAV_LABEL = "\u8bbe\u7f6e\u5bfc\u822a";
const GUEST_LABEL = "\u8bbf\u5ba2\u6a21\u5f0f";
const SIGNED_IN_LABEL = "\u5df2\u767b\u5f55";
const SIGN_OUT_LABEL = "\u9000\u51fa\u767b\u5f55";

export function WorkspaceSidebar({
  navigation,
  sessions,
  authenticated,
  userEmail,
  mobileOpen = false,
  onNavigate,
}: WorkspaceSidebarProps) {
  const primaryNavigation = navigation.filter(
    (item) => item.group === "primary",
  );
  const secondaryNavigation = navigation.filter(
    (item) => item.group === "secondary",
  );

  return (
    <aside
      className={cn("workspace-sidebar", mobileOpen && "is-open")}
      aria-label={SIDEBAR_LABEL}
    >
      <Link className="workspace-sidebar-brand" href="/" onClick={onNavigate}>
        <ImageAsset
          src="/lxueai-logo.png"
          alt={BRAND_NAME}
          width={42}
          height={42}
          priority
        />
        <div>
          <strong>{BRAND_NAME}</strong>
          <span>LxueAI Workspace</span>
        </div>
      </Link>

      <Link className="workspace-new-chat" href="/" onClick={onNavigate}>
        <Plus aria-hidden="true" size={17} />
        {NEW_CHAT_LABEL}
      </Link>

      <nav className="workspace-nav" aria-label={PRIMARY_NAV_LABEL}>
        {primaryNavigation.map((item) => (
          <WorkspaceNavigationLink
            key={item.id}
            item={item}
            onNavigate={onNavigate}
          />
        ))}
      </nav>

      <section
        className="workspace-session-section"
        aria-labelledby="workspace-session-title"
      >
        <div className="workspace-section-title" id="workspace-session-title">
          {RECENT_SESSIONS_LABEL}
        </div>
        <div className="workspace-session-list">
          {sessions.map((session) => (
            <Link
              className="workspace-session-item"
              href={`/?session=${encodeURIComponent(session.id)}` as Route}
              key={session.id}
              onClick={onNavigate}
            >
              <span>{session.title}</span>
              <small>{session.modelDisplayName}</small>
            </Link>
          ))}
          {sessions.length === 0 ? (
            <p className="workspace-empty-copy">{EMPTY_SESSIONS_LABEL}</p>
          ) : null}
        </div>
      </section>

      <nav className="workspace-nav workspace-nav-secondary" aria-label={SETTINGS_NAV_LABEL}>
        {secondaryNavigation.map((item) => (
          <WorkspaceNavigationLink
            key={item.id}
            item={item}
            onNavigate={onNavigate}
          />
        ))}
      </nav>

      <div className="workspace-account-block">
        <span>{authenticated ? (userEmail ?? SIGNED_IN_LABEL) : GUEST_LABEL}</span>
        {authenticated ? (
          <form action={signOut}>
            <button className="workspace-logout-button" type="submit">
              <LogOut aria-hidden="true" size={15} />
              {SIGN_OUT_LABEL}
            </button>
          </form>
        ) : null}
      </div>
    </aside>
  );
}

function WorkspaceNavigationLink({
  item,
  onNavigate,
}: {
  item: WorkspaceSidebarNavigationItem;
  onNavigate?: () => void;
}) {
  const Icon = item.icon ?? ICONS_BY_PAGE[item.id];

  return (
    <Link
      className="workspace-nav-link"
      href={item.href as Route}
      onClick={onNavigate}
    >
      <Icon aria-hidden="true" size={17} />
      <span>{item.label}</span>
    </Link>
  );
}