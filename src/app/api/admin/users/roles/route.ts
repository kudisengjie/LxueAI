import { NextResponse } from "next/server";

import { requireAdminForApi } from "@/lib/admin/api-guard";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const auth = await requireAdminForApi();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const userId = String(body.userId ?? "");
  const role = String(body.role ?? "");

  if (!userId || !["user", "admin"].includes(role)) {
    return NextResponse.json({ error: "Invalid user role update." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("profiles").update({ role }).eq("id", userId);

  if (error) {
    return NextResponse.json({ error: "Unable to update user role." }, { status: 400 });
  }

  await admin.from("admin_audit_events").insert({
    admin_user_id: auth.user.id,
    action: "user_role.update",
    target_type: "profile",
    target_id: userId,
    safe_metadata: { role },
  });

  return NextResponse.json({ ok: true });
}
