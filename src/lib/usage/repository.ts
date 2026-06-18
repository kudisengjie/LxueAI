import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_USER_QUOTA, type UserQuota, getRemainingMessages, isQuotaExceeded } from "./quota";
import type { Database, Json } from "@/lib/supabase/types";

export const MESSAGE_EVENT_TYPE = "message";
export const MODEL_GENERATION_EVENT_TYPE = "model_generation";
export const UPLOAD_EVENT_TYPE = "upload_bytes";

type Client = SupabaseClient<Database>;

export interface UsageSnapshot {
  quota: UserQuota;
  dailyMessagesUsed: number;
  dailyMessagesRemaining: number;
  storageBytesUsed: number;
  canSendMessage: boolean;
}

export function startOfUtcDay(date = new Date()) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())).toISOString();
}

export async function getUserQuota(client: Client, userId: string): Promise<UserQuota> {
  const { data, error } = await client.from("user_quotas").select("daily_messages, storage_bytes, max_file_bytes").eq("user_id", userId).maybeSingle();
  if (error || !data) {
    return DEFAULT_USER_QUOTA;
  }

  return {
    dailyMessages: data.daily_messages,
    storageBytes: data.storage_bytes,
    maxFileBytes: data.max_file_bytes,
  };
}

export async function getTodayMessageUsage(client: Client, userId: string, now = new Date()) {
  const { data, error } = await client
    .from("usage_events")
    .select("quantity")
    .eq("user_id", userId)
    .eq("event_type", MESSAGE_EVENT_TYPE)
    .gte("created_at", startOfUtcDay(now));

  if (error || !data) {
    return 0;
  }

  return data.reduce((sum, event) => sum + event.quantity, 0);
}

export async function getStorageUsage(client: Client, userId: string) {
  const [documents, attachments] = await Promise.all([
    client
      .from("knowledge_documents")
      .select("byte_size")
      .eq("user_id", userId)
      .neq("status", "deleted"),
    client
      .from("message_attachments")
      .select("byte_size")
      .eq("user_id", userId)
      .in("status", ["uploaded", "analyzing", "ready"]),
  ]);

  const documentBytes =
    documents.error || !documents.data
      ? 0
      : documents.data.reduce(
          (sum, document) => sum + document.byte_size,
          0,
        );
  const attachmentBytes =
    attachments.error || !attachments.data
      ? 0
      : attachments.data.reduce(
          (sum, attachment) => sum + attachment.byte_size,
          0,
        );

  return documentBytes + attachmentBytes;
}

export async function getUsageSnapshot(client: Client, userId: string, now = new Date()): Promise<UsageSnapshot> {
  const [quota, dailyMessagesUsed, storageBytesUsed] = await Promise.all([
    getUserQuota(client, userId),
    getTodayMessageUsage(client, userId, now),
    getStorageUsage(client, userId),
  ]);

  return {
    quota,
    dailyMessagesUsed,
    dailyMessagesRemaining: getRemainingMessages(quota, dailyMessagesUsed),
    storageBytesUsed,
    canSendMessage: !isQuotaExceeded(quota, dailyMessagesUsed),
  };
}

export async function recordUsageEvent(client: Client, userId: string, eventType: string, quantity = 1, metadata: Json | null = null) {
  await client.from("usage_events").insert({
    user_id: userId,
    event_type: eventType,
    quantity,
    metadata,
  });
}
