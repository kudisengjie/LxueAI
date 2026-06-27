import { isSupabaseConfigured } from "@/lib/env";
import { listModelSettings } from "@/lib/model-settings/service";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return Response.json({ error: "Supabase is not configured." }, { status: 500 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const providers = await listModelSettings(createSupabaseAdminClient(), data.user.id);
  return Response.json({ providers });
}
