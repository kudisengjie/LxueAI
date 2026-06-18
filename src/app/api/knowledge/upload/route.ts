import { extractTextFromUpload } from "@/lib/documents/extract";
import { isSupabaseConfigured } from "@/lib/env";
import { createEmbeddingClientFromEnv } from "@/lib/ai/embedding";
import { createKnowledgeDocument, prepareKnowledgeChunks } from "@/lib/rag/repository";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { UPLOAD_EVENT_TYPE, getUsageSnapshot, recordUsageEvent } from "@/lib/usage/repository";
import { checkQuota } from "@/lib/usage/quota";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return Response.json({ error: "Supabase is not configured." }, { status: 500 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "Missing file." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const usage = await getUsageSnapshot(admin, userData.user.id);
  const quotaCheck = checkQuota({
    quota: usage.quota,
    usage: {
      messagesToday: usage.dailyMessagesUsed,
      storageBytes: usage.storageBytesUsed,
    },
    requestedMessages: 0,
    requestedStorageBytes: file.size,
  });

  if (!quotaCheck.allowed) {
    return Response.json({ error: "Upload quota exceeded.", reason: quotaCheck.reason }, { status: 413 });
  }

  const extracted = await extractTextFromUpload(file);
  if (extracted.text.length < 8) {
    return Response.json({ error: "Document has too little extractable text." }, { status: 422 });
  }

  const chunks = prepareKnowledgeChunks(extracted.text);
  const embeddingClient = createEmbeddingClientFromEnv();
  const embeddings = await embeddingClient.embedMany(chunks.map((chunk) => chunk.content));
  const storagePath = await tryStoreOriginalFile(admin, userData.user.id, file);
  const result = await createKnowledgeDocument(admin, {
    userId: userData.user.id,
    fileName: extracted.fileName,
    mimeType: extracted.mimeType,
    byteSize: extracted.byteSize,
    text: extracted.text,
    chunks,
    embeddings,
    storagePath,
  });

  await recordUsageEvent(admin, userData.user.id, UPLOAD_EVENT_TYPE, file.size, {
    documentId: result.documentId,
    fileName: extracted.fileName,
  });

  return Response.json(result);
}

async function tryStoreOriginalFile(admin: ReturnType<typeof createSupabaseAdminClient>, userId: string, file: File) {
  const cleanName = file.name.replace(/[^\w.\-]+/g, "_").slice(0, 120) || "document";
  const path = `${userId}/${Date.now()}-${cleanName}`;
  const { error } = await admin.storage.from("knowledge").upload(path, file, {
    contentType: file.type || "application/octet-stream",
    upsert: false,
  });

  return error ? null : path;
}
