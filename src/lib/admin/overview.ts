import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { AdminOverview } from "@/components/admin/types";
import type { Database } from "@/lib/supabase/types";

type Client = SupabaseClient<Database>;

export async function getAdminOverview(client: Client): Promise<AdminOverview> {
  const [providersResult, modelsResult, credentialsResult, settingsResult, usersResult, auditResult] = await Promise.all([
    client.from("ai_providers").select("id, display_name, enabled"),
    client.from("ai_provider_models").select("id, provider_id, admin_enabled, availability"),
    client.from("platform_provider_credentials").select("provider_id, enabled"),
    client.from("ai_platform_settings").select("user_credentials_enabled, custom_openai_enabled, user_key_bypasses_daily_quota").eq("id", true).maybeSingle(),
    client.from("profiles").select("id, email, role").limit(25),
    client.from("admin_audit_events").select("id, action, target_type, created_at").order("created_at", { ascending: false }).limit(25),
  ]);

  const modelsByProvider = new Map<string, number>();
  for (const model of modelsResult.data ?? []) {
    if (!model.admin_enabled || model.availability === "unavailable") continue;
    modelsByProvider.set(model.provider_id, (modelsByProvider.get(model.provider_id) ?? 0) + 1);
  }
  const connectedProviders = new Set(
    (credentialsResult.data ?? [])
      .filter((credential) => credential.enabled)
      .map((credential) => credential.provider_id),
  );

  const providers = (providersResult.data ?? []).map((provider) => ({
    id: provider.id,
    name: provider.display_name,
    enabled: provider.enabled,
    connected: connectedProviders.has(provider.id),
    models: modelsByProvider.get(provider.id) ?? 0,
  }));

  return {
    providers,
    settings: {
      userCredentialsEnabled: settingsResult.data?.user_credentials_enabled ?? true,
      customOpenAIEnabled: settingsResult.data?.custom_openai_enabled ?? true,
      userKeyBypassesDailyQuota: settingsResult.data?.user_key_bypasses_daily_quota ?? true,
    },
    health: [
      {
        label: "Supabase",
        status: providersResult.error ? "error" : "ok",
        detail: providersResult.error ? "连接异常" : "已连接",
      },
      {
        label: "平台 Key",
        status: connectedProviders.size ? "ok" : "warning",
        detail: connectedProviders.size ? `${connectedProviders.size} 个供应商已连接` : "尚未配置平台 Key",
      },
      {
        label: "模型目录",
        status: modelsByProvider.size ? "ok" : "warning",
        detail: modelsByProvider.size ? `${modelsResult.data?.length ?? 0} 个模型记录` : "等待模型发现",
      },
    ],
    users: (usersResult.data ?? []).map((user) => ({
      id: user.id,
      email: user.email,
      role: user.role,
    })),
    auditEvents: (auditResult.data ?? []).map((event) => ({
      id: event.id,
      action: event.action,
      targetType: event.target_type,
      createdAt: event.created_at,
    })),
  };
}
