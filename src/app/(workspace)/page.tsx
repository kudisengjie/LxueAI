import { ChatShell } from "@/components/chat/chat-shell";
import { isSupabaseConfigured } from "@/lib/env";
import { listRecentSessions } from "@/lib/chat/repository";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getUsageSnapshot } from "@/lib/usage/repository";
import { isVisionConfigured } from "@/lib/vision/client";

export default async function Home() {
  const configured = isSupabaseConfigured();
  let userEmail: string | null = null;
  let initialSessions: Awaited<ReturnType<typeof listRecentSessions>> = [];
  let usage: Awaited<ReturnType<typeof getUsageSnapshot>> | null = null;

  if (configured) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        userEmail = data.user.email ?? null;
        initialSessions = await listRecentSessions(supabase, data.user.id);
        usage = await getUsageSnapshot(supabase, data.user.id);
      }
    } catch {
      userEmail = null;
    }
  }

  return (
    <ChatShell
      userEmail={userEmail}
      isConfigured={configured}
      visionEnabled={isVisionConfigured()}
      initialSessions={initialSessions}
      usage={usage}
    />
  );
}
