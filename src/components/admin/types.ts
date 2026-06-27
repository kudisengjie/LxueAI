export interface AdminProviderSummary {
  id: string;
  name: string;
  enabled: boolean;
  connected: boolean;
  models: number;
}

export interface AdminPlatformSettingsSummary {
  userCredentialsEnabled: boolean;
  customOpenAIEnabled: boolean;
  userKeyBypassesDailyQuota: boolean;
}

export interface AdminHealthItem {
  label: string;
  status: "ok" | "warning" | "error";
  detail: string;
}

export interface AdminUserSummary {
  id: string;
  email: string | null;
  role: string;
}

export interface AdminAuditEventSummary {
  id: string;
  action: string;
  targetType: string;
  createdAt: string;
}

export interface AdminOverview {
  providers: AdminProviderSummary[];
  settings: AdminPlatformSettingsSummary;
  health: AdminHealthItem[];
  users: AdminUserSummary[];
  auditEvents: AdminAuditEventSummary[];
}
