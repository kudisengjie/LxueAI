import "server-only";

import { createClient } from "@supabase/supabase-js";
import { requireSupabaseServerEnv } from "@/lib/env";
import type { Database } from "./types";

export function createSupabaseAdminClient() {
  const env = requireSupabaseServerEnv();

  return createClient<Database>(env.url, env.serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
