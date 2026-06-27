import { NextResponse } from "next/server";

import { isSupabaseConfigured } from "@/lib/env";
import { listModelSettings, saveUserProviderCredential } from "@/lib/model-settings/service";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

async function requireUser() {
  if (!isSupabaseConfigured()) {
    return { error: NextResponse.json({ error: "Supabase is not configured." }, { status: 500 }) };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    return { error: NextResponse.json({ error: "Unauthorized." }, { status: 401 }) };
  }

  return { user: data.user };
}

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const providers = await listModelSettings(createSupabaseAdminClient(), auth.user.id);
  return NextResponse.json({ providers });
}

export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const contentType = request.headers.get("content-type") ?? "";
  let providerId = "";
  let apiKey = "";
  let baseUrl = "";

  if (contentType.includes("application/json")) {
    const body = await request.json().catch(() => ({})) as Record<string, unknown>;
    providerId = String(body.providerId ?? "");
    apiKey = String(body.apiKey ?? "");
    baseUrl = String(body.baseUrl ?? "");
  } else {
    const form = await request.formData();
    providerId = String(form.get("providerId") ?? "");
    apiKey = String(form.get("apiKey") ?? "");
    baseUrl = String(form.get("baseUrl") ?? "");
  }

  if (!providerId || !apiKey) {
    return NextResponse.json({ error: "Provider and API key are required." }, { status: 400 });
  }

  try {
    await saveUserProviderCredential({
      client: createSupabaseAdminClient(),
      userId: auth.user.id,
      providerId,
      apiKey,
      baseUrl,
    });
  } catch {
    return NextResponse.json({ error: "Unable to save provider credential." }, { status: 400 });
  }

  if (contentType.includes("application/json")) {
    return NextResponse.json({ ok: true });
  }
  return NextResponse.redirect(new URL("/settings/models", request.url), { status: 303 });
}
