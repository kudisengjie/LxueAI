import { NextResponse } from "next/server";

import { requireAdminForApi } from "@/lib/admin/api-guard";
import { getAdminOverview } from "@/lib/admin/overview";
import { savePlatformProviderCredential } from "@/lib/model-settings/service";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function GET() {
  const auth = await requireAdminForApi();
  if (auth.error) return auth.error;

  const overview = await getAdminOverview(createSupabaseAdminClient());
  return NextResponse.json({ providers: overview.providers });
}

export async function POST(request: Request) {
  const auth = await requireAdminForApi();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const providerId = String(body.providerId ?? "");
  const apiKey = String(body.apiKey ?? "");
  const baseUrl = String(body.baseUrl ?? "");

  if (!providerId || !apiKey) {
    return NextResponse.json({ error: "Provider and API key are required." }, { status: 400 });
  }

  try {
    await savePlatformProviderCredential({
      client: createSupabaseAdminClient(),
      adminUserId: auth.user.id,
      providerId,
      apiKey,
      baseUrl,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Unable to save platform provider." }, { status: 400 });
  }
}
