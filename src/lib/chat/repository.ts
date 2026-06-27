import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { UIMessage } from "ai";
import type { SessionSummary } from "@/components/chat/types";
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
    return "鏂扮殑瀵硅瘽";
  }
  return text.length > 26 ? `${text.slice(0, 26)}...` : text;
}

export async function ensureChatSession(client: Client, userId: string, options: { sessionId?: string | null; firstMessage?: UIMessage; model: string; providerModelId?: string | null }) {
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
      title: options.firstMessage ? getSessionTitle(options.firstMessage) : "鏂扮殑瀵硅瘽",
      model: options.model,
      provider_model_id: options.providerModelId ?? null,
    })
    .select("id")
    .single();

  if (error) {
    throw error;
  }

  return data.id;
}

export async function saveChatMessage(
  client: Client,
  userId: string,
  sessionId: string,
  message: UIMessage,
  options: {
    attachmentIds?: string[];
  } = {},
) {
  const { data, error } = await client
    .from("chat_messages")
    .insert({
      session_id: sessionId,
      user_id: userId,
      role: message.role,
      content: getMessageText(message),
      parts: message.parts as Json,
      metadata: (message.metadata ?? null) as Json | null,
    })
    .select("id")
    .single();

  if (error) {
    throw error;
  }

  if (options.attachmentIds?.length) {
    const { error: attachmentError } = await client
      .from("message_attachments")
      .update({ message_id: data.id })
      .eq("user_id", userId)
      .eq("session_id", sessionId)
      .eq("status", "ready")
      .in("id", options.attachmentIds);

    if (attachmentError) {
      throw attachmentError;
    }
  }

  const { error: sessionError } = await client
    .from("chat_sessions")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", sessionId)
    .eq("user_id", userId);

  if (sessionError) {
    throw sessionError;
  }

  return data.id;
}


export function formatSessionModelDisplayName(model: string | null | undefined) {
  switch (model) {
    case "deepseek-v4-flash":
      return "DeepSeek V4 Flash";
    case "deepseek-v4-pro":
      return "DeepSeek V4 Pro";
    default:
      return model?.trim() || "榛樿妯″瀷";
  }
}

function mapSessionSummary(session: {
  id: string;
  title: string;
  model: string;
  provider_model_id: string | null;
  pinned: boolean;
  updated_at: string;
}): SessionSummary {
  return {
    id: session.id,
    title: session.title,
    providerModelId: session.provider_model_id,
    modelDisplayName: formatSessionModelDisplayName(session.model),
    pinned: session.pinned,
    updatedAt: session.updated_at,
  };
}
export async function listRecentSessions(client: Client, userId: string) {
  const { data, error } = await client
    .from("chat_sessions")
    .select("id, title, model, provider_model_id, pinned, updated_at")
    .eq("user_id", userId)
    .is("archived_at", null)
    .order("pinned", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(30);

  if (error) {
    return [];
  }

  return data.map(mapSessionSummary);
}

