import type { ReactNode } from "react";

import { buildWorkspaceNavigation } from "@/components/workspace/navigation";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { canAccessAdminNavigation } from "@/lib/auth/admin";
import { listRecentSessions } from "@/lib/chat/repository";
import { getWorkspaceFeatureFlags, isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  const configured = isSupabaseConfigured();
  const featureFlags = getWorkspaceFeatureFlags();
  let authenticated = false;
  let administrator = false;
  let userEmail: string | null = null;
  let sessions: Awaited<ReturnType<typeof listRecentSessions>> = [];

  if (configured) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase.auth.getUser();

      if (data.user) {
        authenticated = true;
        userEmail = data.user.email ?? null;
        sessions = await listRecentSessions(supabase, data.user.id);

        try {
          administrator = await canAccessAdminNavigation();
        } catch {
          administrator = false;
        }
      }
    } catch {
      authenticated = false;
      administrator = false;
      userEmail = null;
      sessions = [];
    }
  }

  const navigation = buildWorkspaceNavigation({
    authenticated,
    administrator,
    imageGeneration: featureFlags.imageGeneration,
    videoGeneration: featureFlags.videoGeneration,
    availableGenerationCapabilities: [],
  }).map((item) => ({
    id: item.id,
    label: item.label,
    href: item.href,
    group: item.group,
  }));

  return (
    <WorkspaceShell
      navigation={navigation}
      sessions={sessions}
      authenticated={authenticated}
      userEmail={userEmail}
    >
      {children}
    </WorkspaceShell>
  );
}