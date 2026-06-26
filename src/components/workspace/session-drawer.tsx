"use client";

import { AlertTriangle, Gauge, KeyRound, Sparkles } from "lucide-react";

import type { UsageSnapshot } from "@/lib/usage/repository";
import { WorkspaceDrawer } from "./workspace-drawer";

interface SessionDrawerProps {
  open: boolean;
  modelName: string;
  credentialSource: "user" | "platform";
  usage?: UsageSnapshot | null;
  fallbackActive: boolean;
  onClose(): void;
}

export function SessionDrawer({
  open,
  modelName,
  credentialSource,
  usage,
  fallbackActive,
  onClose,
}: SessionDrawerProps) {
  return (
    <WorkspaceDrawer
      open={open}
      title="会话信息"
      description="查看当前会话的模型、密钥来源和今日额度。"
      onClose={onClose}
    >
      <div className="drawer-stack">
        <InfoRow icon={<Sparkles size={16} />} label="当前模型" value={modelName} />
        <InfoRow
          icon={<KeyRound size={16} />}
          label="密钥来源"
          value={credentialSource === "user" ? "用户密钥" : "平台密钥"}
        />
        <InfoRow
          icon={<Gauge size={16} />}
          label="今日消息"
          value={usage ? `${usage.dailyMessagesRemaining}/${usage.quota.dailyMessages}` : "等待连接"}
        />
        {fallbackActive ? (
          <div className="drawer-warning">
            <AlertTriangle aria-hidden="true" size={16} />
            当前模型不可用，已使用可用模型回退。
          </div>
        ) : (
          <p className="form-note">当前没有触发模型回退。</p>
        )}
      </div>
    </WorkspaceDrawer>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="drawer-metric-card">
      <span>{icon}</span>
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
      </div>
    </div>
  );
}