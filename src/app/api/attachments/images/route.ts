import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { z } from "zod";

import {
  createImageAttachment,
  markAttachmentFailed,
  markAttachmentReady,
} from "@/lib/attachments/repository";
import { ensureChatSession } from "@/lib/chat/repository";
import { getSupabaseServerEnv } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkQuota } from "@/lib/usage/quota";
import {
  getUsageSnapshot,
  recordUsageEvent,
  UPLOAD_EVENT_TYPE,
} from "@/lib/usage/repository";
import {
  createVisionClientFromEnv,
  isVisionConfigured,
} from "@/lib/vision/client";
import {
  getVisionMaxFileBytes,
  validateImageUpload,
} from "@/lib/vision/image-validation";

export const runtime = "nodejs";

const sessionIdSchema = z.string().uuid();

function safeFileName(value: string) {
  return (
    value
      .normalize("NFKC")
      .replace(/[^\p{L}\p{N}._-]+/gu, "_")
      .slice(0, 100) || "image"
  );
}

export async function POST(request: Request) {
  if (!getSupabaseServerEnv()) {
    return jsonError("Supabase is not configured.", 500);
  }

  if (!isVisionConfigured()) {
    return jsonError("Vision provider is not configured.", 503);
  }

  const supabase = await createSupabaseServerClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData.user) {
    return jsonError("Unauthorized.", 401);
  }

  const formData = await request.formData();
  const parsedSessionId = sessionIdSchema.safeParse(formData.get("sessionId"));
  const image = formData.get("image");

  if (!parsedSessionId.success || !(image instanceof File)) {
    return jsonError("A valid sessionId and image are required.", 400);
  }

  const userId = userData.user.id;
  const sessionId = parsedSessionId.data;
  const admin = createSupabaseAdminClient();
  const { data: existingSession, error: sessionError } = await admin
    .from("chat_sessions")
    .select("user_id")
    .eq("id", sessionId)
    .maybeSingle();

  if (sessionError) {
    return jsonError("Unable to validate the chat session.", 500);
  }

  if (existingSession && existingSession.user_id !== userId) {
    return jsonError("Chat session does not belong to this user.", 403);
  }

  await ensureChatSession(admin, userId, {
    sessionId,
    model: "deepseek-v4-flash",
  });

  const usage = await getUsageSnapshot(admin, userId);
  const quotaCheck = checkQuota({
    quota: usage.quota,
    usage: {
      messagesToday: usage.dailyMessagesUsed,
      storageBytes: usage.storageBytesUsed,
    },
    requestedMessages: 0,
    requestedStorageBytes: image.size,
  });

  if (!quotaCheck.allowed) {
    return Response.json(
      {
        error: "Upload quota exceeded.",
        reason: quotaCheck.reason,
      },
      { status: 413 },
    );
  }

  const bytes = new Uint8Array(await image.arrayBuffer());
  let mimeType: ReturnType<typeof validateImageUpload>;

  try {
    mimeType = validateImageUpload({
      bytes,
      mimeType: image.type,
      size: image.size,
      maxBytes: Math.min(
        usage.quota.maxFileBytes,
        getVisionMaxFileBytes(),
      ),
    });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Invalid image.",
      415,
    );
  }

  const storagePath = `${userId}/${sessionId}/${randomUUID()}-${safeFileName(image.name)}`;
  const { error: uploadError } = await admin.storage
    .from("knowledge")
    .upload(storagePath, bytes, {
      contentType: mimeType,
      upsert: false,
    });

  if (uploadError) {
    return jsonError("Unable to store the image.", 502);
  }

  let attachmentId: string | undefined;

  try {
    const attachment = await createImageAttachment(admin, {
      userId,
      sessionId,
      mimeType,
      byteSize: image.size,
      storagePath,
    });
    attachmentId = attachment.id;

    const analysis = await createVisionClientFromEnv().analyze({
      mimeType,
      base64: Buffer.from(bytes).toString("base64"),
    });

    await markAttachmentReady(admin, attachment.id, userId, analysis);
    await recordUsageEvent(admin, userId, UPLOAD_EVENT_TYPE, image.size, {
      attachmentId: attachment.id,
      sessionId,
      kind: "image",
    });

    return Response.json(
      {
        attachmentId: attachment.id,
        status: "ready",
        analysis,
      },
      { status: 201 },
    );
  } catch {
    if (attachmentId) {
      await markAttachmentFailed(admin, attachmentId, userId).catch(
        () => undefined,
      );
    }

    await admin.storage
      .from("knowledge")
      .remove([storagePath])
      .catch(() => undefined);

    return jsonError("Image analysis failed.", 502);
  }
}

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}
