import { LoginWorkspaceState } from "@/components/auth/login-workspace-state";
import { ModelSettingsWorkspacePage } from "@/components/model-settings/model-settings-workspace-page";
import { isSupabaseConfigured } from "@/lib/env";
import { listModelSettings } from "@/lib/model-settings/service";
import type { ModelSettingsProvider } from "@/lib/model-settings/types";
import { listProviderDefinitions } from "@/lib/providers/catalog";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function buildLocalModelSettingsProviders(): ModelSettingsProvider[] {
  return listProviderDefinitions().map((provider) => ({
    id: provider.slug,
    slug: provider.slug,
    displayName: provider.displayName,
    kind: provider.kind,
    officialUrl: provider.officialUrl,
    apiKeyUrl: provider.apiKeyUrl,
    defaultBaseUrl: provider.defaultBaseUrl ?? null,
    supportsDynamicDiscovery: provider.dynamicDiscovery,
    credential:
      provider.slug === "deepseek" && process.env.DEEPSEEK_API_KEY
        ? {
            last4: process.env.DEEPSEEK_API_KEY.slice(-4).padStart(4, "*"),
            status: "unverified",
            enabled: true,
          }
        : null,
    models: provider.fallbackModels.map((model) => ({
      id: `${provider.slug}:${model.modelId}`,
      modelId: model.modelId,
      displayName: model.displayName,
      capabilities: model.capabilities,
      source: "platform",
      enabled: true,
    })),
  }));
}

export default async function ModelsSettingsPage() {
  const configured = isSupabaseConfigured();

  if (!configured) {
    return (
      <ModelSettingsWorkspacePage
        authenticated
        configured={false}
        providers={buildLocalModelSettingsProviders()}
      />
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();

  if (!data.user) {
    return <LoginWorkspaceState configured />;
  }

  const providers = await listModelSettings(
    createSupabaseAdminClient(),
    data.user.id,
  );

  return (
    <ModelSettingsWorkspacePage
      authenticated
      configured
      providers={providers}
    />
  );
}
