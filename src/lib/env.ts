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

export function requireCredentialEncryptionEnv() {
  const encodedKey = process.env.MODEL_CREDENTIALS_MASTER_KEY?.trim();
  const version = Number(
    process.env.MODEL_CREDENTIALS_KEY_VERSION ?? "1",
  );

  if (!encodedKey || !Number.isInteger(version) || version < 1) {
    throw new Error("Missing or invalid credential encryption environment.");
  }

  const hasOnlyBase64Characters = /^[A-Za-z0-9+/]*={0,2}$/.test(
    encodedKey,
  );
  const hasValidLength =
    encodedKey.length % 4 !== 1 &&
    (!encodedKey.includes("=") || encodedKey.length % 4 === 0);
  const key = Buffer.from(encodedKey, "base64");
  const canonicalKey = key.toString("base64").replace(/=+$/, "");
  const canonicalInput = encodedKey.replace(/=+$/, "");

  if (
    !hasOnlyBase64Characters ||
    !hasValidLength ||
    canonicalKey !== canonicalInput
  ) {
    throw new Error("MODEL_CREDENTIALS_MASTER_KEY must be valid base64.");
  }

  if (key.length !== 32) {
    throw new Error(
      "MODEL_CREDENTIALS_MASTER_KEY must decode to 32 bytes.",
    );
  }

  return { key, version };
}

function parseBooleanFlag(value: string | undefined) {
  return value?.trim().toLowerCase() === "true";
}

export function getWorkspaceFeatureFlags() {
  return {
    imageGeneration: parseBooleanFlag(process.env.IMAGE_GENERATION_ENABLED),
    videoGeneration: parseBooleanFlag(process.env.VIDEO_GENERATION_ENABLED),
  };
}

export function isSupabaseConfigured() {
  return Boolean(getSupabasePublicEnv());
}
