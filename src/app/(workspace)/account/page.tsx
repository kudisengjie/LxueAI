import { redirect } from "next/navigation";

import { AccountWorkspaceState } from "@/components/auth/account-workspace-state";
import { LoginWorkspaceState } from "@/components/auth/login-workspace-state";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getUsageSnapshot } from "@/lib/usage/repository";

export default async function AccountPage() {
  const configured = isSupabaseConfigured();

  if (!configured) {
    return <LoginWorkspaceState configured={false} />;
  }

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();

  if (!data.user) {
    return <LoginWorkspaceState configured={true} />;
  }

  const usage = await getUsageSnapshot(supabase, data.user.id);
  const email = data.user.email;

  if (!email) {
    redirect("/");
  }

  return <AccountWorkspaceState userEmail={email} usage={usage} />;
}