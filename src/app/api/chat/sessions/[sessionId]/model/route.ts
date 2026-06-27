import { z } from "zod";

import { isSupabaseConfigured } from "@/lib/env";
import { resolveLegacyDeepSeekSelection } from "@/lib/model-settings/chat-resolution";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const paramsSchema = z.object({
  sessionId: z.string().uuid(),
});

const bodySchema = z.object({
  providerModelId: z.string().trim().min(1).max(160),
});

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

interface ModelRouteContext {
  params: Promise<{ sessionId: string }>;
}

export async function POST(request: Request, context: ModelRouteContext) {
  if (!isSupabaseConfigured()) {
    return Response.json({ error: "Supabase is not configured." }, { status: 500 });
  }

  const params = paramsSchema.safeParse(await context.params);
  if (!params.success) {
    return Response.json({ error: "Invalid session id." }, { status: 400 });
  }

  const body = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!body.success) {
    return Response.json({ error: "Invalid model selection." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const { data: session, error: sessionError } = await admin
    .from("chat_sessions")
    .select("id, user_id")
    .eq("id", params.data.sessionId)
    .maybeSingle();

  if (sessionError) {
    return Response.json({ error: "Unable to validate session." }, { status: 500 });
  }
  if (!session || session.user_id !== userData.user.id) {
    return Response.json({ error: "Session not found." }, { status: 404 });
  }

  let model = resolveLegacyDeepSeekSelection(body.data.providerModelId, "fast");
  let providerModelId: string | null = null;

  if (!model && isUuid(body.data.providerModelId)) {
    const { data: providerModel, error: modelError } = await admin
      .from("ai_provider_models")
      .select("id, model_id, admin_enabled, availability")
      .eq("id", body.data.providerModelId)
      .eq("admin_enabled", true)
      .neq("availability", "unavailable")
      .maybeSingle();

    if (modelError) {
      return Response.json({ error: "Unable to validate model." }, { status: 500 });
    }
    if (providerModel) {
      model = providerModel.model_id;
      providerModelId = providerModel.id;
    }
  }

  if (!model) {
    return Response.json({ error: "Model is unavailable." }, { status: 400 });
  }

  const { error: updateError } = await admin
    .from("chat_sessions")
    .update({
      model,
      provider_model_id: providerModelId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.data.sessionId)
    .eq("user_id", userData.user.id);

  if (updateError) {
    return Response.json({ error: "Unable to update session model." }, { status: 500 });
  }

  return Response.json({ ok: true, model, providerModelId });
}
