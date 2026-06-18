export interface SupabasePublicEnv {
  url: string;
  publishableKey: string;
}

export interface SupabaseServerEnv extends SupabasePublicEnv {
  serviceRoleKey: string;
}

export function getSupabasePublicEnv(): SupabasePublicEnv | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    return null;
  }

  return { url, publishableKey };
}

export function getSupabaseServerEnv(): SupabaseServerEnv | null {
  const publicEnv = getSupabasePublicEnv();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!publicEnv || !serviceRoleKey) {
    return null;
  }

  return { ...publicEnv, serviceRoleKey };
}

export function requireSupabasePublicEnv(): SupabasePublicEnv {
  const env = getSupabasePublicEnv();
  if (!env) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  }
  return env;
}

export function requireSupabaseServerEnv(): SupabaseServerEnv {
  const env = getSupabaseServerEnv();
  if (!env) {
    throw new Error("Missing Supabase server environment variables.");
  }
  return env;
}

export function isSupabaseConfigured() {
  return Boolean(getSupabasePublicEnv());
}
