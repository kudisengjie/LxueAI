import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { UIMessage } from "ai";
import type { Database, Json } from "@/lib/supabase/types";

type Client = SupabaseClient<Database>;

export function getMessageText(message: UIMessage) {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("\n")
    .trim();
}

export function getSessionTitle(message: UIMessage) {
  const text = getMessageText(message);
  if (!text) {
    return "新的对话";
  }
  return text.length > 26 ? `${text.slice(0, 26)}...` : text;
}

export async function ensureChatSession(client: Client, userId: string, options: { sessionId?: string | null; firstMessage?: UIMessage; model: string }) {
  if (options.sessionId) {
    const { data } = await client.from("chat_sessions").select("id").eq("id", options.sessionId).eq("user_id", userId).maybeSingle();
    if (data?.id) {
      return data.id;
    }
  }

  const { data, error } = await client
    .from("chat_sessions")
    .insert({
      id: options.sessionId ?? undefined,
      user_id: userId,
      title: options.firstMessage ? getSessionTitle(options.firstMessage) : "新的对话",
      model: options.model,
    })
    .select("id")
    .single();

  if (error) {
    throw error;
  }

  return data.id;
}

export async function saveChatMessage(client: Client, userId: string, sessionId: string, message: UIMessage) {
  await client.from("chat_messages").insert({
    session_id: sessionId,
    user_id: userId,
    role: message.role,
    content: getMessageText(message),
    parts: message.parts as Json,
    metadata: (message.metadata ?? null) as Json | null,
  });

  await client.from("chat_sessions").update({ updated_at: new Date().toISOString() }).eq("id", sessionId).eq("user_id", userId);
}

export async function listRecentSessions(client: Client, userId: string) {
  const { data, error } = await client
    .from("chat_sessions")
    .select("id, title, model, pinned, updated_at")
    .eq("user_id", userId)
    .is("archived_at", null)
    .order("pinned", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(30);

  if (error) {
    return [];
  }

  return data;
}
