import { convertToModelMessages, streamText, stepCountIs, type UIMessage } from "ai";
import { z } from "zod";
import { getDeepSeekLanguageModel, getDeepSeekModelId, type DeepSeekModelId } from "@/lib/ai/deepseek-provider";
import { ensureChatSession, saveChatMessage } from "@/lib/chat/repository";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createLxueTools } from "@/lib/tools";
import { getUsageSnapshot, MESSAGE_EVENT_TYPE, recordUsageEvent } from "@/lib/usage/repository";

export const runtime = "nodejs";

const chatRequestSchema = z.object({
  messages: z.array(z.custom<UIMessage>()).min(1),
  sessionId: z.string().uuid().optional().nullable(),
  model: z.string().optional(),
  useKnowledge: z.boolean().default(true),
});

const SYSTEM_PROMPT = `你是零雪AI，一个冷静、清晰、可靠的中文 AI 助手。
你必须优先用中文回答，除非用户明确要求其他语言。
你可以使用内嵌工具：知识库检索、计算、当前时间、文档摘要。
当使用知识库结果时，要在答案末尾列出简短来源，格式为“来源：文件名 #chunk”。
不要声称已访问用户没有提供或工具没有返回的资料。`;

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return jsonError("Supabase is not configured.", 500);
  }

  const parsed = chatRequestSchema.safeParse(await request.json());
  if (!parsed.success) {
    return jsonError("Invalid chat request.", 400);
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return jsonError("Unauthorized.", 401);
  }

  const admin = createSupabaseAdminClient();
  const usage = await getUsageSnapshot(admin, data.user.id);
  if (!usage.canSendMessage) {
    return jsonError("今日消息额度已用完。", 429, { usage });
  }

  const { messages, sessionId: requestedSessionId, model: requestedModel, useKnowledge } = parsed.data;
  const model = getDeepSeekModelId({ model: requestedModel as DeepSeekModelId | undefined });
  const lastUserMessage = [...messages].reverse().find((message) => message.role === "user");
  const sessionId = await ensureChatSession(admin, data.user.id, {
    sessionId: requestedSessionId,
    firstMessage: lastUserMessage,
    model,
  });

  const newestMessage = messages[messages.length - 1];
  if (newestMessage?.role === "user") {
    await saveChatMessage(admin, data.user.id, sessionId, newestMessage);
  }

  const tools = useKnowledge
    ? createLxueTools({
        client: admin,
        userId: data.user.id,
        sessionId,
        webEnabled: false,
      })
    : undefined;
  const modelMessages = await convertToModelMessages(messages, {
    tools,
    ignoreIncompleteToolCalls: true,
  });

  const result = streamText({
    model: getDeepSeekLanguageModel(model),
    system: SYSTEM_PROMPT,
    messages: modelMessages,
    tools,
    stopWhen: stepCountIs(5),
    temperature: 0.4,
  });

  return result.toUIMessageStreamResponse({
    originalMessages: messages,
    onFinish: async ({ responseMessage, isAborted }) => {
      if (!isAborted) {
        await saveChatMessage(admin, data.user.id, sessionId, responseMessage);
        await recordUsageEvent(admin, data.user.id, MESSAGE_EVENT_TYPE, 1, {
          sessionId,
          model,
        });
      }
    },
    onError: (streamError) => {
      if (streamError instanceof Error) {
        return streamError.message;
      }
      return "零雪AI暂时无法完成回复。";
    },
  });
}

function jsonError(message: string, status: number, extra?: Record<string, unknown>) {
  return Response.json({ error: message, ...extra }, { status });
}
