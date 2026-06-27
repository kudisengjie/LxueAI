import { NextResponse } from "next/server";

import { requireAdminForApi } from "@/lib/admin/api-guard";
import { getAdminOverview } from "@/lib/admin/overview";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function GET() {
  const auth = await requireAdminForApi();
  if (auth.error) return auth.error;

  const overview = await getAdminOverview(createSupabaseAdminClient());
  return NextResponse.json({ overview });
}
