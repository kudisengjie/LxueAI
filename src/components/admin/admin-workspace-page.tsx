import { Activity, ClipboardList, DatabaseZap, KeyRound, Route, UsersRound } from "lucide-react";

import { PageHeader, SectionPanel, StatusBadge } from "@/components/workspace/primitives";
import type { AdminOverview } from "./types";

interface AdminWorkspacePageProps {
  authorized: boolean;
  overview: AdminOverview;
}

const healthTone = {
  ok: "success",
  warning: "warning",
  error: "error",
} as const;

export function AdminWorkspacePage({ authorized, overview }: AdminWorkspacePageProps) {
  if (!authorized) {
    return (
      <div className="admin-workspace-page">
        <PageHeader
          eyebrow="Admin"
          title="管理员后台"
          description="当前账号没有管理员权限。"
          actions={<StatusBadge tone="error">无权限</StatusBadge>}
        />
      </div>
    );
  }

  return (
    <div className="admin-workspace-page">
      <PageHeader
        eyebrow="Admin"
        title="管理员后台"
        description="管理平台供应商连接、模型发现、能力路由、用户角色、策略、健康状态与审计日志。"
        actions={<StatusBadge tone="success">已启用</StatusBadge>}
      />

      <div className="admin-grid">
        <SectionPanel className="admin-card admin-card-wide">
          <div className="admin-card-title">
            <KeyRound aria-hidden="true" size={18} />
            <h2>平台供应商连接</h2>
          </div>
          <div className="admin-provider-table">
            {overview.providers.map((provider) => (
              <div className="admin-provider-row" key={provider.id}>
                <strong>{provider.name}</strong>
                <span>{provider.models} 个模型</span>
                <StatusBadge tone={provider.connected ? "success" : "warning"}>
                  {provider.connected ? "已连接" : "未连接"}
                </StatusBadge>
                <StatusBadge tone={provider.enabled ? "success" : "neutral"}>
                  {provider.enabled ? "已启用" : "已停用"}
                </StatusBadge>
              </div>
            ))}
          </div>
        </SectionPanel>

        <SectionPanel className="admin-card">
          <div className="admin-card-title">
            <DatabaseZap aria-hidden="true" size={18} />
            <h2>模型发现</h2>
          </div>
          <p>管理员可触发平台 Key 的模型发现，并将能力写入统一 provider/capability 路由。</p>
        </SectionPanel>

        <SectionPanel className="admin-card">
          <div className="admin-card-title">
            <Route aria-hidden="true" size={18} />
            <h2>策略</h2>
          </div>
          <ul className="admin-policy-list">
            <li>用户自带 Key：{overview.settings.userCredentialsEnabled ? "允许" : "关闭"}</li>
            <li>自定义 OpenAI-compatible：{overview.settings.customOpenAIEnabled ? "允许" : "关闭"}</li>
            <li>用户 Key 绕过日额度：{overview.settings.userKeyBypassesDailyQuota ? "允许" : "关闭"}</li>
          </ul>
        </SectionPanel>

        <SectionPanel className="admin-card">
          <div className="admin-card-title">
            <Activity aria-hidden="true" size={18} />
            <h2>健康状态</h2>
          </div>
          <div className="admin-health-list">
            {overview.health.map((item) => (
              <div className="admin-health-row" key={item.label}>
                <StatusBadge tone={healthTone[item.status]}>{item.label}</StatusBadge>
                <span>{item.detail}</span>
              </div>
            ))}
          </div>
        </SectionPanel>

        <SectionPanel className="admin-card">
          <div className="admin-card-title">
            <UsersRound aria-hidden="true" size={18} />
            <h2>用户角色</h2>
          </div>
          <div className="admin-user-list">
            {overview.users.map((user) => (
              <div className="admin-user-row" key={user.id}>
                <span>{user.email ?? user.id}</span>
                <strong>{user.role}</strong>
              </div>
            ))}
          </div>
        </SectionPanel>

        <SectionPanel className="admin-card admin-card-wide">
          <div className="admin-card-title">
            <ClipboardList aria-hidden="true" size={18} />
            <h2>审计日志</h2>
          </div>
          <div className="admin-audit-list">
            {overview.auditEvents.length ? (
              overview.auditEvents.map((event) => (
                <div className="admin-audit-row" key={event.id}>
                  <span>{event.action}</span>
                  <small>{event.targetType} · {new Date(event.createdAt).toLocaleString("zh-CN")}</small>
                </div>
              ))
            ) : (
              <p className="workspace-empty-copy">暂无审计事件。</p>
            )}
          </div>
        </SectionPanel>
      </div>
    </div>
  );
}

