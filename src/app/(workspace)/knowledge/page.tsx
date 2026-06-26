import { KnowledgeWorkspacePage } from "@/components/knowledge/knowledge-workspace-page";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getUsageSnapshot } from "@/lib/usage/repository";

export default async function KnowledgePage() {
  const configured = isSupabaseConfigured();
  let authenticated = false;
  let usage: Awaited<ReturnType<typeof getUsageSnapshot>> | null = null;

  if (configured) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase.auth.getUser();

      if (data.user) {
        authenticated = true;
        usage = await getUsageSnapshot(supabase, data.user.id);
      }
    } catch {
      authenticated = false;
      usage = null;
    }
  }

  return (
    <KnowledgeWorkspacePage
      authenticated={authenticated}
      configured={configured}
      usage={usage}
    />
  );
}