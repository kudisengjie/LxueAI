import { HardDrive, LogOut, MessageSquare, ShieldCheck, Smartphone } from "lucide-react";

import { signOut } from "@/app/auth/actions";
import { SectionPanel, StatusBadge } from "@/components/workspace/primitives";
import type { UsageSnapshot } from "@/lib/usage/repository";

interface AccountWorkspaceStateProps {
  userEmail: string;
  usage?: UsageSnapshot | null;
  localMode?: boolean;
}

export function AccountWorkspaceState({ userEmail, usage, localMode = false }: AccountWorkspaceStateProps) {
  return (
    <div className="account-workspace-state">
      <header className="page-header">
        <div>
          <div className="page-eyebrow">Account</div>
          <h1>账户中心</h1>
          <p>
            查看登录状态、今日额度和知识库占用。模型 API 与管理员能力会在对应工作台页面管理。
          </p>
        </div>
        <div className="page-actions">
          <StatusBadge tone={localMode ? "warning" : "success"}>
            {localMode ? "本地测试" : "已登录"}
          </StatusBadge>
        </div>
      </header>

      <div className="account-grid">
        <SectionPanel className="account-card">
          <Smartphone aria-hidden="true" size={20} />
          <small>{localMode ? "当前模式" : "登录手机号"}</small>
          <strong>{userEmail}</strong>
        </SectionPanel>
        <SectionPanel className="account-card">
          <MessageSquare aria-hidden="true" size={20} />
          <small>今日消息</small>
          <strong>
            {usage ? `${usage.dailyMessagesRemaining}/${usage.quota.dailyMessages}` : "本地不计量"}
          </strong>
        </SectionPanel>
        <SectionPanel className="account-card">
          <HardDrive aria-hidden="true" size={20} />
          <small>存储额度</small>
          <strong>
            {usage
              ? `${formatBytes(usage.storageBytesUsed)} / ${formatBytes(usage.quota.storageBytes)}`
              : "本地不持久化"}
          </strong>
        </SectionPanel>
        <SectionPanel className="account-card account-card-wide">
          <ShieldCheck aria-hidden="true" size={20} />
          <small>隐私边界</small>
          <p>
            正式登录后，会话、知识库、附件和用户 API Key 会按账号隔离；API Key 会在服务端加密保存。本地测试模式只用于开发预览，不保存云端会话。
          </p>
        </SectionPanel>
      </div>

      {!localMode ? (
        <form action={signOut}>
          <button className="workspace-logout-button account-logout-button" type="submit">
            <LogOut aria-hidden="true" size={16} />
            退出登录
          </button>
        </form>
      ) : null}
    </div>
  );
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
