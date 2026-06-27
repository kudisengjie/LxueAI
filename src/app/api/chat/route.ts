import {
  convertToModelMessages,
  safeValidateUIMessages,
  stepCountIs,
  streamText,
  type UIMessage,
} from "ai";

import { classifyDeepSeekError } from "@/lib/ai/deepseek-errors";
import { loadReadyAttachments } from "@/lib/attachments/repository";
import { buildChatGenerationConfig } from "@/lib/chat/orchestrator";
import { chatRequestSchema } from "@/lib/chat/request";
import { ensureChatSession, saveChatMessage } from "@/lib/chat/repository";
import { getSupabaseServerEnv } from "@/lib/env";
import { resolveChatLanguageModel } from "@/lib/model-settings/chat-resolution";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createLxueTools } from "@/lib/tools";
import {
  getUsageSnapshot,
  MESSAGE_EVENT_TYPE,
  MODEL_GENERATION_EVENT_TYPE,
  recordUsageEvent,
} from "@/lib/usage/repository";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!getSupabaseServerEnv()) {
    return jsonError("Supabase is not configured.", 500);
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  const parsed = chatRequestSchema.safeParse(body);

  if (!parsed.success) {
    return jsonError("Invalid chat request.", 400);
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    return jsonError("Unauthorized.", 401);
  }

  const admin = createSupabaseAdminClient();
  const userId = data.user.id;
  const usage = await getUsageSnapshot(admin, userId);

  if (!usage.canSendMessage) {
    return jsonError("今日消息额度已用完。", 429, { usage });
  }

  const {
    messages: unvalidatedMessages,
    sessionId: requestedSessionId,
    mode,
    providerModelId,
    attachmentIds,
    useKnowledge,
    useWeb,
  } = parsed.data;
  const validated = await safeValidateUIMessages<UIMessage>({
    messages: unvalidatedMessages,
  });

  if (!validated.success) {
    return jsonError("Invalid chat messages.", 400);
  }

  const messages = validated.data;
  const newestMessage = messages[messages.length - 1];

  if (newestMessage?.role !== "user") {
    return jsonError("The newest chat message must be from the user.", 400);
  }

  const initialGeneration = buildChatGenerationConfig({
    mode,
    userId,
    evidence: [],
  });
  const { data: existingSession, error: sessionError } = await admin
    .from("chat_sessions")
    .select("user_id")
    .eq("id", requestedSessionId)
    .maybeSingle();

  if (sessionError) {
    return jsonError("Unable to validate the chat session.", 500);
  }

  if (existingSession && existingSession.user_id !== userId) {
    return jsonError("Chat session does not belong to this user.", 403);
  }

  const resolvedModel = await resolveChatLanguageModel({
    client: admin,
    userId,
    providerModelId,
    mode,
    providerRequestBody: initialGeneration.providerRequestBody,
  });

  const sessionId = await ensureChatSession(admin, userId, {
    sessionId: requestedSessionId,
    firstMessage: newestMessage,
    model: resolvedModel.modelId,
    providerModelId: resolvedModel.providerModelId,
  });
  const uniqueAttachmentIds = [...new Set(attachmentIds)];
  const attachmentEvidence = await loadReadyAttachments(
    admin,
    userId,
    sessionId,
    uniqueAttachmentIds,
  );

  if (attachmentEvidence.length !== uniqueAttachmentIds.length) {
    return jsonError(
      "One or more image attachments are unavailable or not ready.",
      400,
    );
  }

  const tools = createLxueTools({
    client: admin,
    userId,
    sessionId,
    knowledgeEnabled: useKnowledge,
    webEnabled: useWeb,
  });

  await saveChatMessage(admin, userId, sessionId, newestMessage, {
    attachmentIds: uniqueAttachmentIds,
  });

  const generation = buildChatGenerationConfig({
    mode,
    userId,
    evidence: attachmentEvidence,
  });
  const modelMessages = await convertToModelMessages(messages, {
    tools,
    ignoreIncompleteToolCalls: true,
  });
  const startedAt = Date.now();
  const result = streamText({
    model: resolvedModel.languageModel,
    system: generation.system,
    messages: modelMessages,
    tools,
    stopWhen: stepCountIs(5),
    ...("temperature" in generation
      ? { temperature: generation.temperature }
      : {}),
    onFinish: async ({ totalUsage, steps, finishReason, text }) => {
      const toolCount = steps.reduce(
        (sum, step) => sum + step.toolCalls.length,
        0,
      );

      await Promise.all([
        recordUsageEvent(admin, userId, MESSAGE_EVENT_TYPE, 1, {
          sessionId,
          mode,
          model: resolvedModel.modelId,
          providerModelId: resolvedModel.providerModelId,
          credentialSource: resolvedModel.credentialSource,
        }),
        recordUsageEvent(
          admin,
          userId,
          MODEL_GENERATION_EVENT_TYPE,
          1,
          {
            sessionId,
            mode,
            model: resolvedModel.modelId,
            providerModelId: resolvedModel.providerModelId,
            credentialSource: resolvedModel.credentialSource,
            status: text.trim() ? "success" : "empty_response",
            durationMs: Date.now() - startedAt,
            inputTokens: totalUsage.inputTokens ?? null,
            outputTokens: totalUsage.outputTokens ?? null,
            totalTokens: totalUsage.totalTokens ?? null,
            cacheReadTokens:
              totalUsage.inputTokenDetails.cacheReadTokens ?? null,
            cacheWriteTokens:
              totalUsage.inputTokenDetails.cacheWriteTokens ?? null,
            reasoningTokens:
              totalUsage.outputTokenDetails.reasoningTokens ?? null,
            toolCount,
            finishReason,
          },
        ),
      ]);
    },
    onError: async ({ error: streamError }) => {
      await recordUsageEvent(
        admin,
        userId,
        MODEL_GENERATION_EVENT_TYPE,
        1,
        {
          sessionId,
          mode,
          model: resolvedModel.modelId,
          providerModelId: resolvedModel.providerModelId,
          credentialSource: resolvedModel.credentialSource,
          status: "failed",
          errorCode: classifyDeepSeekError(streamError),
          durationMs: Date.now() - startedAt,
        },
      );
    },
  });

  return result.toUIMessageStreamResponse({
    originalMessages: messages,
    sendReasoning: mode === "thinking",
    sendSources: true,
    messageMetadata: ({ part }) =>
      part.type === "finish"
        ? {
            mode,
            model: resolvedModel.modelId,
            providerModelId: resolvedModel.providerModelId,
            credentialSource: resolvedModel.credentialSource,
            totalUsage: part.totalUsage,
          }
        : undefined,
    onFinish: async ({ responseMessage, isAborted }) => {
      if (!isAborted) {
        await saveChatMessage(admin, userId, sessionId, responseMessage);
      }
    },
    onError: getChatErrorMessage,
  });
}

function getChatErrorMessage(error: unknown) {
  switch (classifyDeepSeekError(error)) {
    case "auth_error":
      return "零雪AI 的模型凭证无效，请检查模型/API 设置。";
    case "quota_error":
      return "模型额度不足，请稍后再试或更换 API Key。";
    case "rate_limited":
      return "请求过于频繁，请稍后重试。";
    case "provider_timeout":
      return "模型响应超时，请重试。";
    case "empty_response":
      return "模型没有返回有效内容，请重试。";
    case "invalid_tool_call":
      return "工具调用参数无效，请换一种说法重试。";
    case "provider_unavailable":
      return "零雪AI 暂时无法完成回复，请稍后重试。";
  }
}

function jsonError(
  message: string,
  status: number,
  extra?: Record<string, unknown>,
) {
  return Response.json({ error: message, ...extra }, { status });
}


