import { LoginWorkspaceState } from "@/components/auth/login-workspace-state";
import { ModelSettingsWorkspacePage } from "@/components/model-settings/model-settings-workspace-page";
import { isSupabaseConfigured } from "@/lib/env";
import { listModelSettings } from "@/lib/model-settings/service";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function ModelsSettingsPage() {
  const configured = isSupabaseConfigured();

  if (!configured) {
    return <LoginWorkspaceState configured={false} />;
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
