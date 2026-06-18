import { buildDeepSeekModeConfig } from "@/lib/ai/deepseek-mode";
import type { DeepSeekModelId } from "@/lib/ai/deepseek-provider";
import { buildEvidenceContext } from "@/lib/evidence/context";
import type { EvidenceItem } from "@/lib/evidence/types";

const SYSTEM_PROMPT = `你是零雪AI，一个冷静、清晰、可靠的中文 AI 助手。
优先使用中文回答，除非用户明确要求其他语言。
你可以使用内嵌工具完成知识库检索、实时联网搜索、安全计算、当前时间和文档摘要。
不要声称已访问工具没有返回、用户没有上传或系统没有提供的资料。
实时检索失败时，必须明确说明尚未完成实时核验，不得把旧知识表述成已核验事实。
遇到图片证据中的不确定项时，必须保留不确定性，不得臆测。`;

export interface ChatGenerationConfig {
  model: DeepSeekModelId;
  system: string;
  providerRequestBody: Record<string, unknown>;
  temperature?: number;
}

export function buildChatGenerationConfig(input: {
  mode: "fast" | "thinking";
  userId: string;
  evidence: EvidenceItem[];
}): ChatGenerationConfig {
  const mode = buildDeepSeekModeConfig(input.mode, input.userId);
  const evidenceContext = buildEvidenceContext(input.evidence);
  const system = evidenceContext
    ? `${SYSTEM_PROMPT}

以下是本轮经过服务端验证的证据。回答中引用这些证据时，使用对应的 [1]、[2] 编号；不要编造不存在的编号。

${evidenceContext}`
    : SYSTEM_PROMPT;
  const base = {
    model: mode.model,
    system,
    providerRequestBody: mode.requestBody,
  };

  return "temperature" in mode
    ? {
        ...base,
        temperature: mode.temperature,
      }
    : base;
}
