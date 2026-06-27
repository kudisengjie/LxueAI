"use client";

import {
  Bot,
  CalendarClock,
  CircleUserRound,
  Folder,
  Image,
  Library,
  LogOut,
  MessageSquare,
  Plug,
  Search,
  Settings2,
  Shield,
  SquarePen,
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

const SIDEBAR_LABEL = "工作台导航";
const NEW_CHAT_LABEL = "新对话";
const SEARCH_LABEL = "搜索";
const SCHEDULED_LABEL = "已安排";
const PLUGINS_LABEL = "插件";
const PINNED_LABEL = "置顶";
const PROJECT_LABEL = "项目";
const DIALOGUE_LABEL = "对话";
const EMPTY_PINNED_LABEL = "暂无置顶";
const EMPTY_SESSIONS_LABEL = "暂无历史会话";
const GUEST_LABEL = "本地访客";
const SIGNED_IN_LABEL = "登录账号";
const SIGN_OUT_LABEL = "退出登录";

export function WorkspaceSidebar({
  navigation,
  sessions,
  authenticated,
  userEmail,
  mobileOpen = false,
  onNavigate,
}: WorkspaceSidebarProps) {
  const secondaryNavigation = navigation.filter(
    (item) => item.group === "secondary",
  );
  const pinnedSessions = sessions.filter((session) => session.pinned);
  const accountLabel = authenticated ? (userEmail ?? "已登录") : GUEST_LABEL;
  const avatarLabel = accountLabel.trim().slice(0, 1).toUpperCase() || "L";

  return (
    <aside
      className={cn("workspace-sidebar", mobileOpen && "is-open")}
      aria-label={SIDEBAR_LABEL}
    >
      <nav className="workspace-quick-actions" aria-label="快捷操作">
        <Link className="workspace-nav-link workspace-action-link" href="/" onClick={onNavigate}>
          <SquarePen aria-hidden="true" size={18} />
          <span>{NEW_CHAT_LABEL}</span>
        </Link>
        <Link className="workspace-nav-link workspace-action-link" href="/?search=1" onClick={onNavigate}>
          <Search aria-hidden="true" size={18} />
          <span>{SEARCH_LABEL}</span>
        </Link>
      </nav>

      <nav className="workspace-utility-actions" aria-label="扩展功能">
        <button className="workspace-nav-link workspace-static-action" type="button">
          <CalendarClock aria-hidden="true" size={18} />
          <span>{SCHEDULED_LABEL}</span>
        </button>
        <button className="workspace-nav-link workspace-static-action" type="button">
          <Plug aria-hidden="true" size={18} />
          <span>{PLUGINS_LABEL}</span>
        </button>
      </nav>

      <section className="workspace-sidebar-section" aria-labelledby="workspace-pinned-title">
        <div className="workspace-section-title" id="workspace-pinned-title">
          {PINNED_LABEL}
        </div>
        <div className="workspace-session-list compact">
          {pinnedSessions.map((session) => (
            <SessionLink key={session.id} session={session} onNavigate={onNavigate} />
          ))}
          {pinnedSessions.length === 0 ? (
            <p className="workspace-empty-copy">{EMPTY_PINNED_LABEL}</p>
          ) : null}
        </div>
      </section>

      <section className="workspace-sidebar-section" aria-labelledby="workspace-project-title">
        <div className="workspace-section-title" id="workspace-project-title">
          {PROJECT_LABEL}
        </div>
        <Link className="workspace-project-link" href="/" onClick={onNavigate}>
          <Folder aria-hidden="true" size={17} />
          <ImageAsset
            src="/lxueai-logo.png"
            alt="LxueAI"
            width={22}
            height={22}
            priority
          />
          <span>LxueAI</span>
        </Link>
        <nav className="workspace-nav workspace-nav-secondary" aria-label="项目设置">
          {secondaryNavigation.map((item) => (
            <WorkspaceNavigationLink
              key={item.id}
              item={item}
              onNavigate={onNavigate}
            />
          ))}
        </nav>
      </section>

      <section
        className="workspace-sidebar-section workspace-session-section"
        aria-labelledby="workspace-session-title"
      >
        <div className="workspace-section-title" id="workspace-session-title">
          {DIALOGUE_LABEL}
        </div>
        <div className="workspace-session-list">
          {sessions.map((session) => (
            <SessionLink key={session.id} session={session} onNavigate={onNavigate} />
          ))}
          {sessions.length === 0 ? (
            <p className="workspace-empty-copy">{EMPTY_SESSIONS_LABEL}</p>
          ) : null}
        </div>
      </section>

      <div className="workspace-account-block">
        <div className="workspace-account-avatar" aria-hidden="true">
          {avatarLabel}
        </div>
        <div className="workspace-account-text">
          <strong>{accountLabel}</strong>
          <span>{authenticated ? SIGNED_IN_LABEL : GUEST_LABEL}</span>
        </div>
        {authenticated && userEmail !== "本地测试模式" ? (
          <form action={signOut}>
            <button className="workspace-logout-button" type="submit" aria-label={SIGN_OUT_LABEL}>
              <LogOut aria-hidden="true" size={15} />
            </button>
          </form>
        ) : (
          <CircleUserRound aria-hidden="true" size={18} />
        )}
      </div>
    </aside>
  );
}

function SessionLink({
  session,
  onNavigate,
}: {
  session: SessionSummary;
  onNavigate?: () => void;
}) {
  return (
    <Link
      className="workspace-session-item"
      href={`/?session=${encodeURIComponent(session.id)}` as Route}
      onClick={onNavigate}
    >
      <MessageSquare aria-hidden="true" size={15} />
      <span>{session.title}</span>
      <small>{session.modelDisplayName}</small>
    </Link>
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
