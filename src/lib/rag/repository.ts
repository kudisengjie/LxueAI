import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/types";
import { chunkText, type TextChunk } from "./chunking";

type Client = SupabaseClient<Database>;

export interface KnowledgeSource {
  id: string;
  documentId: string;
  fileName: string;
  content: string;
  similarity: number;
  chunkIndex: number;
}

export function vectorToPostgresLiteral(vector: number[]) {
  return `[${vector.map((value) => Number(value).toFixed(8)).join(",")}]`;
}

export function estimateTokens(text: string) {
  return Math.ceil(text.length / 3.8);
}

export function prepareKnowledgeChunks(text: string, options?: { maxChars?: number; overlapChars?: number }) {
  return chunkText(text, options).map((chunk) => ({
    ...chunk,
    tokenEstimate: estimateTokens(chunk.content),
  }));
}

export async function createKnowledgeDocument(
  client: Client,
  input: {
    userId: string;
    fileName: string;
    mimeType: string;
    byteSize: number;
    text: string;
    embeddings: number[][];
    chunks?: Array<TextChunk & { tokenEstimate?: number }>;
    storagePath?: string | null;
  },
) {
  const chunks = input.chunks ?? prepareKnowledgeChunks(input.text);
  if (chunks.length !== input.embeddings.length) {
    throw new Error("Chunk count and embedding count differ.");
  }

  const { data: document, error: documentError } = await client
    .from("knowledge_documents")
    .insert({
      user_id: input.userId,
      file_name: input.fileName,
      mime_type: input.mimeType,
      byte_size: input.byteSize,
      storage_path: input.storagePath ?? null,
      text_preview: input.text.slice(0, 500),
      status: "ready",
    })
    .select("id")
    .single();

  if (documentError) {
    throw documentError;
  }

  const rows = chunks.map((chunk, index) => ({
    document_id: document.id,
    user_id: input.userId,
    chunk_index: chunk.index,
    content: chunk.content,
    token_estimate: chunk.tokenEstimate ?? estimateTokens(chunk.content),
    embedding: vectorToPostgresLiteral(input.embeddings[index]),
    metadata: {
      startOffset: chunk.startOffset,
      endOffset: chunk.endOffset,
    } satisfies Json,
  }));

  if (rows.length > 0) {
    const { error } = await client.from("knowledge_chunks").insert(rows);
    if (error) {
      throw error;
    }
  }

  return { documentId: document.id, chunksInserted: rows.length };
}

export async function searchKnowledgeChunks(client: Client, userId: string, embedding: number[], limit = 6): Promise<KnowledgeSource[]> {
  const { data, error } = await client.rpc("match_knowledge_chunks", {
    query_embedding: vectorToPostgresLiteral(embedding),
    match_user_id: userId,
    match_count: limit,
  });

  if (error || !data) {
    return [];
  }

  return data.map((row) => ({
    id: row.id,
    documentId: row.document_id,
    fileName: row.file_name,
    content: row.content,
    similarity: row.similarity,
    chunkIndex: row.chunk_index,
  }));
}

export async function getDocumentChunks(client: Client, userId: string, documentId: string) {
  const { data, error } = await client
    .from("knowledge_chunks")
    .select("content, chunk_index")
    .eq("user_id", userId)
    .eq("document_id", documentId)
    .order("chunk_index", { ascending: true })
    .limit(12);

  if (error || !data) {
    return [];
  }

  return data;
}
