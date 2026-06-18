import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

export type DeepSeekModelId = "deepseek-v4-flash" | "deepseek-v4-pro" | (string & {});

export interface DeepSeekConfigInput {
  apiKey?: string;
  baseURL?: string;
  defaultModel?: DeepSeekModelId;
}

export interface DeepSeekConfig {
  apiKey: string;
  baseURL: string;
  defaultModel: DeepSeekModelId;
}

export function getDeepSeekConfig(input: DeepSeekConfigInput = {}): DeepSeekConfig {
  const apiKey = input.apiKey ?? process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    throw new Error("Missing DEEPSEEK_API_KEY");
  }

  return {
    apiKey,
    baseURL: input.baseURL ?? process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com",
    defaultModel:
      input.defaultModel ??
      (process.env.DEEPSEEK_DEFAULT_MODEL as DeepSeekModelId | undefined) ??
      "deepseek-v4-flash",
  };
}

export function getDeepSeekModelId(input: { model?: DeepSeekModelId } = {}) {
  return input.model ?? (process.env.DEEPSEEK_DEFAULT_MODEL as DeepSeekModelId | undefined) ?? "deepseek-v4-flash";
}

export function createDeepSeekProvider(
  input: DeepSeekConfigInput & {
    requestBody?: Record<string, unknown>;
  } = {},
) {
  const config = getDeepSeekConfig(input);

  return createOpenAICompatible<DeepSeekModelId, string, string, string>({
    name: "deepseek",
    includeUsage: true,
    transformRequestBody: (body) => ({
      ...body,
      ...input.requestBody,
    }),
    apiKey: config.apiKey,
    baseURL: config.baseURL,
  });
}

export function getDeepSeekLanguageModel(
  model?: DeepSeekModelId,
  requestBody?: Record<string, unknown>,
) {
  return createDeepSeekProvider({ requestBody })(getDeepSeekModelId({ model }));
}
