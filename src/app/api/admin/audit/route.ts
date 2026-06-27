import { NextResponse } from "next/server";

import { requireAdminForApi } from "@/lib/admin/api-guard";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function GET() {
  const auth = await requireAdminForApi();
  if (auth.error) return auth.error;

  const { data, error } = await createSupabaseAdminClient()
    .from("admin_audit_events")
    .select("id, action, target_type, target_id, safe_metadata, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: "Unable to load audit events." }, { status: 500 });
  }

  return NextResponse.json({ events: data });
}
