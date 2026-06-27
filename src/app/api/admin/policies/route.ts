import { NextResponse } from "next/server";

import { requireAdminForApi } from "@/lib/admin/api-guard";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  const auth = await requireAdminForApi();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const patch = {
    ...(typeof body.userCredentialsEnabled === "boolean" ? { user_credentials_enabled: body.userCredentialsEnabled } : {}),
    ...(typeof body.customOpenAIEnabled === "boolean" ? { custom_openai_enabled: body.customOpenAIEnabled } : {}),
    ...(typeof body.userKeyBypassesDailyQuota === "boolean" ? { user_key_bypasses_daily_quota: body.userKeyBypassesDailyQuota } : {}),
    updated_by: auth.user.id,
  };

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("ai_platform_settings")
    .upsert({ id: true, ...patch }, { onConflict: "id" });

  if (error) {
    return NextResponse.json({ error: "Unable to update policies." }, { status: 400 });
  }

  await admin.from("admin_audit_events").insert({
    admin_user_id: auth.user.id,
    action: "platform_settings.update",
    target_type: "platform_settings",
    safe_metadata: patch,
  });

  return NextResponse.json({ ok: true });
}
