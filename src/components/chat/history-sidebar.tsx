"use client";

import { History, LogOut, Plus } from "lucide-react";
import Image from "next/image";

import { signOut } from "@/app/auth/actions";
import type { SessionSummary } from "./types";

export function HistorySidebar(props: {
  sessions: SessionSummary[];
  activeSessionId: string;
  mobileOpen: boolean;
  authenticated: boolean;
  onNewChat(): void;
  onSelectSession(id: string): void;
}) {
  return (
    <aside
      className={`history-panel ${props.mobileOpen ? "is-open" : ""}`}
    >
      <div className="brand-block">
        <Image
          src="/lxueai-logo.png"
          alt="零雪AI"
          className="brand-crystal"
          width={42}
          height={42}
          priority
        />
        <div>
          <strong>零雪AI</strong>
          <span>多模型智能工作台</span>
        </div>
      </div>

      <button
        className="new-chat-button"
        type="button"
        onClick={props.onNewChat}
      >
        <Plus aria-hidden="true" size={17} />
        新建对话
      </button>

      <div className="history-title">
        <History aria-hidden="true" size={16} />
        历史记录
      </div>

      <div className="session-list">
        {props.sessions.map((session) => (
          <button
            className={
              session.id === props.activeSessionId
                ? "session-item active"
                : "session-item"
            }
            key={session.id}
            type="button"
            onClick={() => props.onSelectSession(session.id)}
          >
            <span>{session.title}</span>
            <small>
              {(session.providerModelId ?? session.modelDisplayName).includes("pro") ? "深度思考" : "快速"}
            </small>
          </button>
        ))}
        {props.sessions.length === 0 ? (
          <p className="empty-copy">暂无历史</p>
        ) : null}
      </div>

      {props.authenticated ? (
        <form action={signOut}>
          <button className="ghost-button full" type="submit">
            <LogOut aria-hidden="true" size={16} />
            退出登录
          </button>
        </form>
      ) : null}
    </aside>
  );
}
