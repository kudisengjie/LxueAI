import { redirect } from "next/navigation";

import { AccountWorkspaceState } from "@/components/auth/account-workspace-state";
import { LoginWorkspaceState } from "@/components/auth/login-workspace-state";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getUsageSnapshot } from "@/lib/usage/repository";

function getUserDisplayName(user: { phone?: string | null; email?: string | null }) {
  return user.phone ?? user.email ?? null;
}

export default async function AccountPage() {
  const configured = isSupabaseConfigured();

  if (!configured) {
    return <AccountWorkspaceState userEmail="本地测试模式" usage={null} localMode />;
  }

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();

  if (!data.user) {
    return <LoginWorkspaceState configured={true} />;
  }

  const usage = await getUsageSnapshot(supabase, data.user.id);
  const displayName = getUserDisplayName(data.user);

  if (!displayName) {
    redirect("/");
  }

  return <AccountWorkspaceState userEmail={displayName} usage={usage} />;
}
