import type { SupabaseClient } from "@supabase/supabase-js";

import type { EvidenceItem } from "@/lib/evidence/types";
import type { Database, Json } from "@/lib/supabase/types";
import {
  visualAnalysisSchema,
  type VisualAnalysis,
} from "@/lib/vision/client";

type Client = SupabaseClient<Database>;
type AttachmentRow = Database["public"]["Tables"]["message_attachments"]["Row"];

function analysisToJson(analysis: VisualAnalysis): Json {
  return {
    description: analysis.description,
    ocrText: analysis.ocrText,
    objects: analysis.objects,
    uncertainties: analysis.uncertainties,
  };
}

export function attachmentToEvidence(
  attachment: Pick<AttachmentRow, "id" | "status" | "analysis">,
): EvidenceItem {
  if (attachment.status !== "ready") {
    throw new Error("Attachment is not ready");
  }

  const parsed = visualAnalysisSchema.safeParse(attachment.analysis);

  if (!parsed.success) {
    throw new Error("Attachment contains invalid visual analysis");
  }

  const analysis = parsed.data;
  const sections = [`描述：${analysis.description}`];

  if (analysis.ocrText) {
    sections.push(`OCR：${analysis.ocrText}`);
  }

  if (analysis.objects.length > 0) {
    sections.push(`对象：${analysis.objects.join("、")}`);
  }

  if (analysis.uncertainties.length > 0) {
    sections.push(`不确定项：${analysis.uncertainties.join("；")}`);
  }

  return {
    id: attachment.id,
    kind: "image",
    title: "图片分析",
    content: sections.join("\n"),
    metadata: {
      attachmentId: attachment.id,
    },
  };
}

export async function createImageAttachment(
  client: Client,
  input: {
    userId: string;
    sessionId: string;
    mimeType: string;
    byteSize: number;
    storagePath: string;
  },
) {
  const { data, error } = await client
    .from("message_attachments")
    .insert({
      user_id: input.userId,
      session_id: input.sessionId,
      mime_type: input.mimeType,
      byte_size: input.byteSize,
      storage_path: input.storagePath,
      status: "analyzing",
    })
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function markAttachmentReady(
  client: Client,
  id: string,
  userId: string,
  analysis: VisualAnalysis,
) {
  const { error } = await client
    .from("message_attachments")
    .update({
      status: "ready",
      analysis: analysisToJson(analysis),
    })
    .eq("id", id)
    .eq("user_id", userId);

  if (error) {
    throw error;
  }
}

export async function markAttachmentFailed(
  client: Client,
  id: string,
  userId: string,
) {
  const { error } = await client
    .from("message_attachments")
    .update({
      status: "failed",
      analysis: null,
    })
    .eq("id", id)
    .eq("user_id", userId);

  if (error) {
    throw error;
  }
}

export async function loadReadyAttachments(
  client: Client,
  userId: string,
  sessionId: string,
  ids: string[],
) {
  if (ids.length === 0) {
    return [];
  }

  const { data, error } = await client
    .from("message_attachments")
    .select("id, status, analysis")
    .eq("user_id", userId)
    .eq("session_id", sessionId)
    .eq("status", "ready")
    .in("id", ids)
    .limit(Math.min(ids.length, 4));

  if (error) {
    throw error;
  }

  return (data ?? []).map(attachmentToEvidence);
}

export async function getOwnedAttachment(
  client: Client,
  userId: string,
  attachmentId: string,
) {
  const { data, error } = await client
    .from("message_attachments")
    .select("*")
    .eq("id", attachmentId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

export async function deleteAttachment(
  client: Client,
  userId: string,
  attachmentId: string,
) {
  const { error } = await client
    .from("message_attachments")
    .delete()
    .eq("id", attachmentId)
    .eq("user_id", userId);

  if (error) {
    throw error;
  }
}
