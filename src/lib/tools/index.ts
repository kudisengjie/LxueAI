import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { tool, type ToolSet } from "ai";
import { z } from "zod";
import { createEmbeddingClientFromEnv } from "@/lib/ai/embedding";
import type { Database, Json } from "@/lib/supabase/types";
import { calculateExpression } from "./calculator";
import { getDocumentChunks, searchKnowledgeChunks } from "@/lib/rag/repository";
import {
  createWebSearchClientFromEnv,
  getWebSearchMaxResults,
} from "@/lib/web/search";
import { recordWebSearchEvent } from "@/lib/web/repository";

type Client = SupabaseClient<Database>;

export interface LxueToolContext {
  client: Client;
  userId: string;
  sessionId?: string | null;
  knowledgeEnabled: boolean;
  webEnabled: boolean;
}

export function createLxueTools(context: LxueToolContext): ToolSet {
  const tools: ToolSet = {
    calculate: tool({
      title: "计算",
      description: "Evaluate a small arithmetic expression. Only numbers and arithmetic operators are accepted.",
      inputSchema: z.object({
        expression: z.string().min(1).max(120),
      }),
      execute: async ({ expression }) => {
        const result = calculateExpression(expression);
        await recordToolInvocation(context, "calculate", { expression }, { result });
        return { result };
      },
    }),
    currentTime: tool({
      title: "当前时间",
      description: "Return the current date and time for a requested IANA time zone.",
      inputSchema: z.object({
        timeZone: z.string().default("Asia/Shanghai").optional(),
      }),
      execute: async ({ timeZone = "Asia/Shanghai" }) => {
        const now = new Date();
        const formatted = new Intl.DateTimeFormat("zh-CN", {
          dateStyle: "full",
          timeStyle: "medium",
          timeZone,
        }).format(now);
        const output = { iso: now.toISOString(), timeZone, formatted };
        await recordToolInvocation(context, "currentTime", { timeZone }, output);
        return output;
      },
    }),
  };

  if (context.knowledgeEnabled) {
    tools.searchKnowledgeBase = tool({
      title: "知识库检索",
      description:
        "Search the user's private knowledge base and return short, citable source snippets.",
      inputSchema: z.object({
        query: z
          .string()
          .min(2)
          .max(300)
          .describe("Search query in the user's language."),
        limit: z.number().int().min(1).max(8).default(5).optional(),
      }),
      execute: async ({ query, limit = 5 }) => {
        const embeddingClient = createEmbeddingClientFromEnv();
        const [embedding] = await embeddingClient.embedMany([query]);
        const sources = await searchKnowledgeChunks(
          context.client,
          context.userId,
          embedding,
          limit,
        );
        await recordToolInvocation(
          context,
          "searchKnowledgeBase",
          { query, limit },
          { sources },
        );
        return { sources };
      },
    });

    tools.summarizeDocument = tool({
      title: "文档摘要",
      description: "Fetch the first chunks of a known uploaded document for summarization.",
      inputSchema: z.object({
        documentId: z.string().uuid(),
      }),
      execute: async ({ documentId }) => {
        const chunks = await getDocumentChunks(context.client, context.userId, documentId);
        const excerpt = chunks.map((chunk) => chunk.content).join("\n\n").slice(0, 6000);
        const output = { documentId, excerpt, chunkCount: chunks.length };
        await recordToolInvocation(context, "summarizeDocument", { documentId }, output);
        return output;
      },
    });
  }

  if (context.webEnabled) {
    tools.searchWeb = tool({
      title: "联网搜索",
      description:
        "Search the public web for current information and return citable sources.",
      inputSchema: z.object({
        query: z.string().min(2).max(300),
        recencyDays: z.number().int().min(1).max(365).optional(),
        maxResults: z.number().int().min(1).max(6).optional(),
      }),
      execute: async ({ query, recencyDays, maxResults }) => {
        const startedAt = Date.now();
        const provider = "tavily";

        try {
          const client = createWebSearchClientFromEnv();
          const sources = await client.search({
            query,
            recencyDays,
            maxResults: Math.min(
              maxResults ?? getWebSearchMaxResults(),
              getWebSearchMaxResults(),
            ),
          });

          await recordWebSearchEvent(context.client, {
            userId: context.userId,
            sessionId: context.sessionId,
            query,
            provider,
            results: sources,
            durationMs: Date.now() - startedAt,
            status: "success",
          });

          return { sources };
        } catch (error) {
          await recordWebSearchEvent(context.client, {
            userId: context.userId,
            sessionId: context.sessionId,
            query,
            provider,
            results: [],
            durationMs: Date.now() - startedAt,
            status: "failed",
            errorCode:
              error instanceof Error ? error.message.slice(0, 160) : "unknown",
          });
          throw error;
        }
      },
    });
  }

  return tools;
}

async function recordToolInvocation(context: LxueToolContext, toolName: string, input: unknown, output: unknown) {
  await context.client.from("tool_invocations").insert({
    user_id: context.userId,
    session_id: context.sessionId ?? null,
    tool_name: toolName,
    input: input as Json,
    output: output as Json,
  });
}
