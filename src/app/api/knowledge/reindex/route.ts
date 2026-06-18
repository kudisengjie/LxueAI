import { z } from "zod";
import { createEmbeddingClientFromEnv } from "@/lib/ai/embedding";
import { isSupabaseConfigured } from "@/lib/env";
import { vectorToPostgresLiteral } from "@/lib/rag/repository";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const requestSchema = z.object({
  documentId: z.string().uuid(),
});

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return Response.json({ error: "Supabase is not configured." }, { status: 500 });
  }

  const parsed = requestSchema.safeParse(await request.json());
  if (!parsed.success) {
    return Response.json({ error: "Invalid reindex request." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const { data: chunks, error } = await admin
    .from("knowledge_chunks")
    .select("id, content")
    .eq("user_id", userData.user.id)
    .eq("document_id", parsed.data.documentId)
    .order("chunk_index", { ascending: true });

  if (error || !chunks || chunks.length === 0) {
    return Response.json({ error: "No chunks found for document." }, { status: 404 });
  }

  const embeddingClient = createEmbeddingClientFromEnv();
  const embeddings = await embeddingClient.embedMany(chunks.map((chunk) => chunk.content));

  await Promise.all(
    chunks.map((chunk, index) =>
      admin
        .from("knowledge_chunks")
        .update({ embedding: vectorToPostgresLiteral(embeddings[index]) })
        .eq("id", chunk.id)
        .eq("user_id", userData.user.id),
    ),
  );

  return Response.json({ documentId: parsed.data.documentId, chunksReindexed: chunks.length });
}
