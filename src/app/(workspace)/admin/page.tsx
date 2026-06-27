import { LoginWorkspaceState } from "@/components/auth/login-workspace-state";
import { AdminWorkspacePage } from "@/components/admin/admin-workspace-page";
import type { AdminOverview } from "@/components/admin/types";
import { AdminAccessError, requireAdminUser } from "@/lib/auth/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { getAdminOverview } from "@/lib/admin/overview";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const emptyOverview: AdminOverview = {
  providers: [],
  settings: {
    userCredentialsEnabled: true,
    customOpenAIEnabled: true,
    userKeyBypassesDailyQuota: true,
  },
  health: [],
  users: [],
  auditEvents: [],
};

export default async function AdminPage() {
  if (!isSupabaseConfigured()) {
    return <LoginWorkspaceState configured={false} />;
  }

  try {
    await requireAdminUser();
  } catch (error) {
    if (error instanceof AdminAccessError) {
      return <AdminWorkspacePage authorized={false} overview={emptyOverview} />;
    }
    return <AdminWorkspacePage authorized={false} overview={emptyOverview} />;
  }

  const overview = await getAdminOverview(createSupabaseAdminClient());
  return <AdminWorkspacePage authorized overview={overview} />;
}
