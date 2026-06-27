import { NextResponse } from "next/server";

import { isSupabaseConfigured } from "@/lib/env";
import { discoverUserCredentialModels } from "@/lib/model-settings/service";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

interface DiscoverRouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: DiscoverRouteContext) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 500 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const result = await discoverUserCredentialModels({
      client: createSupabaseAdminClient(),
      userId: data.user.id,
      providerId: id,
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Unable to discover provider models." }, { status: 400 });
  }
}
