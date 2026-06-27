import { NextResponse } from "next/server";

import { requireAdminForApi } from "@/lib/admin/api-guard";
import { discoverPlatformCredentialModels } from "@/lib/model-settings/service";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

interface AdminDiscoverContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: AdminDiscoverContext) {
  const auth = await requireAdminForApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;

  try {
    const result = await discoverPlatformCredentialModels({
      client: createSupabaseAdminClient(),
      adminUserId: auth.user.id,
      providerId: id,
    });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Unable to discover platform models." }, { status: 400 });
  }
}
