import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, Json } from "@/lib/supabase/types";
import type { WebSource } from "./search";

type Client = SupabaseClient<Database>;

export async function recordWebSearchEvent(
  client: Client,
  input: {
    userId: string;
    sessionId?: string | null;
    query: string;
    provider: string;
    results: WebSource[];
    durationMs: number;
    status: "success" | "failed";
    errorCode?: string;
  },
) {
  const results = input.results.map((source) => ({
    id: source.id,
    title: source.title,
    url: source.url,
    snippet: source.snippet,
    ...(source.publishedAt ? { publishedAt: source.publishedAt } : {}),
    fetchedAt: source.fetchedAt,
    score: source.score,
  })) satisfies Json;

  await client.from("web_search_events").insert({
    user_id: input.userId,
    session_id: input.sessionId ?? null,
    query: input.query,
    provider: input.provider,
    results,
    duration_ms: input.durationMs,
    status: input.status,
    error_code: input.errorCode ?? null,
  });
}
