import "server-only";

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/types";

export const rateLimitPolicies = {
  chat: { windowMs: 60_000, maxRequests: 20 },
  providerValidation: {
    windowMs: 10 * 60_000,
    maxRequests: 8,
  },
  providerDiscovery: {
    windowMs: 10 * 60_000,
    maxRequests: 12,
  },
  adminMutation: { windowMs: 60_000, maxRequests: 30 },
} as const;

export class RateLimitExceededError extends Error {
  readonly code = "rate_limited";
  readonly status = 429;

  constructor() {
    super("请求过于频繁，请稍后重试。");
    this.name = "RateLimitExceededError";
  }
}

export function isRateLimitExceeded(
  count: number,
  policy: { maxRequests: number },
) {
  return count >= policy.maxRequests;
}

export async function enforceRateLimit(input: {
  client: SupabaseClient<Database>;
  action: keyof typeof rateLimitPolicies;
  userId?: string;
  ip: string;
  now?: Date;
}) {
  const policy = rateLimitPolicies[input.action];
  const now = input.now ?? new Date();
  const salt = process.env.RATE_LIMIT_HASH_SALT;
  if (!salt) {
    throw new Error("Missing RATE_LIMIT_HASH_SALT.");
  }

  const ipHash = createHash("sha256")
    .update(`${salt}:${input.ip}`)
    .digest("hex");
  const since = new Date(
    now.getTime() - policy.windowMs,
  ).toISOString();
  const query = input.client
    .from("api_rate_limit_events")
    .select("id", { count: "exact", head: true })
    .eq("action", input.action)
    .eq("ip_hash", ipHash)
    .gte("created_at", since);
  const scoped = input.userId
    ? query.eq("user_id", input.userId)
    : query.is("user_id", null);
  const { count, error } = await scoped;
  if (error) {
    throw error;
  }
  if (isRateLimitExceeded(count ?? 0, policy)) {
    throw new RateLimitExceededError();
  }

  const { error: insertError } = await input.client
    .from("api_rate_limit_events")
    .insert({
      user_id: input.userId ?? null,
      ip_hash: ipHash,
      action: input.action,
    });
  if (insertError) {
    throw insertError;
  }
}
