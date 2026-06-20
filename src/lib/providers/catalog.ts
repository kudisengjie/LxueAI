import { ProviderError } from "./errors";
import type {
  DiscoveredModel,
  ProviderCapability,
  ProviderDefinition,
} from "./types";

const capabilityOrder: ProviderCapability[] = [
  "chat",
  "reasoning",
  "vision",
  "tools",
  "embedding",
  "web_search",
];

function model(
  modelId: string,
  capabilities: ProviderCapability[],
  displayName = modelId,
): DiscoveredModel {
  return {
    modelId,
    displayName,
    capabilities: mergeModelCapabilities(capabilities, []),
    source: "official_catalog",
    availability: "unverified",
  };
}

function searchProvider(
  slug: string,
  displayName: string,
  officialUrl: string,
  apiKeyUrl: string,
  defaultBaseUrl: string,
): ProviderDefinition {
  return {
    slug,
    displayName,
    kind: "search",
    officialUrl,
    apiKeyUrl,
    defaultBaseUrl,
    dynamicDiscovery: false,
    fallbackModels: [],
  };
}

const providerDefinitions: ProviderDefinition[] = [
  {
    slug: "deepseek",
    displayName: "DeepSeek",
    kind: "llm",
    officialUrl: "https://www.deepseek.com/",
    apiKeyUrl: "https://platform.deepseek.com/",
    defaultBaseUrl: "https://api.deepseek.com",
    dynamicDiscovery: true,
    fallbackModels: [
      model(
        "deepseek-v4-flash",
        ["chat", "reasoning", "tools"],
        "DeepSeek V4 Flash",
      ),
      model(
        "deepseek-v4-pro",
        ["chat", "reasoning", "tools"],
        "DeepSeek V4 Pro",
      ),
    ],
  },
  {
    slug: "kimi",
    displayName: "Kimi",
    kind: "llm",
    officialUrl: "https://www.kimi.com/",
    apiKeyUrl: "https://platform.kimi.com/",
    defaultBaseUrl: "https://api.moonshot.cn/v1",
    dynamicDiscovery: true,
    fallbackModels: [
      model(
        "kimi-k2.6",
        ["chat", "reasoning", "vision", "tools"],
        "Kimi K2.6",
      ),
    ],
  },
  {
    slug: "zhipu",
    displayName: "智谱",
    kind: "llm",
    officialUrl: "https://www.bigmodel.cn/",
    apiKeyUrl:
      "https://open.bigmodel.cn/usercenter/apikeys",
    defaultBaseUrl:
      "https://open.bigmodel.cn/api/paas/v4",
    dynamicDiscovery: true,
    fallbackModels: [
      model(
        "glm-5.2",
        ["chat", "reasoning", "tools"],
        "GLM-5.2",
      ),
      model(
        "glm-5v-turbo",
        ["chat", "reasoning", "vision", "tools"],
        "GLM-5V Turbo",
      ),
      model("embedding-3", ["embedding"], "Embedding-3"),
    ],
  },
  {
    slug: "minimax",
    displayName: "MiniMax",
    kind: "llm",
    officialUrl: "https://www.minimaxi.com/",
    apiKeyUrl:
      "https://platform.minimaxi.com/user-center/basic-information/interface-key",
    defaultBaseUrl: "https://api.minimaxi.com/v1",
    dynamicDiscovery: true,
    fallbackModels: [
      model(
        "MiniMax-M3",
        ["chat", "reasoning", "tools"],
        "MiniMax M3",
      ),
      model(
        "MiniMax-M2.7-highspeed",
        ["chat", "reasoning", "tools"],
        "MiniMax M2.7 Highspeed",
      ),
    ],
  },
  {
    slug: "hunyuan",
    displayName: "腾讯混元",
    kind: "llm",
    officialUrl: "https://hunyuan.tencent.com/",
    apiKeyUrl:
      "https://console.cloud.tencent.com/hunyuan/api-key",
    defaultBaseUrl:
      "https://api.hunyuan.cloud.tencent.com/v1",
    dynamicDiscovery: true,
    fallbackModels: [
      model(
        "hunyuan-turbos-latest",
        ["chat", "tools"],
        "混元 TurboS",
      ),
      model(
        "hunyuan-vision",
        ["chat", "vision"],
        "混元 Vision",
      ),
    ],
  },
  {
    slug: "qwen",
    displayName: "阿里千问",
    kind: "llm",
    officialUrl: "https://tongyi.aliyun.com/",
    apiKeyUrl: "https://bailian.console.aliyun.com/",
    defaultBaseUrl:
      "https://dashscope.aliyuncs.com/compatible-mode/v1",
    dynamicDiscovery: true,
    fallbackModels: [
      model("qwen-plus", ["chat", "tools"], "Qwen Plus"),
    ],
  },
  {
    slug: "mimo",
    displayName: "小米 MiMo",
    kind: "llm",
    officialUrl: "https://mimo.mi.com/",
    apiKeyUrl: "https://mimo.mi.com/",
    defaultBaseUrl: "https://api.xiaomimimo.com/v1",
    dynamicDiscovery: true,
    fallbackModels: [
      model(
        "mimo-v2.5",
        ["chat", "reasoning", "tools"],
        "MiMo V2.5",
      ),
      model(
        "mimo-v2.5-pro",
        ["chat", "reasoning", "tools"],
        "MiMo V2.5 Pro",
      ),
    ],
  },
  searchProvider(
    "tavily",
    "Tavily",
    "https://tavily.com/",
    "https://app.tavily.com/",
    "https://api.tavily.com",
  ),
  searchProvider(
    "bocha",
    "博查",
    "https://open.bochaai.com/",
    "https://open.bochaai.com/",
    "https://api.bochaai.com/v1",
  ),
  {
    slug: "custom-openai",
    displayName: "自定义 OpenAI-compatible",
    kind: "custom",
    officialUrl:
      "https://platform.openai.com/docs/api-reference",
    apiKeyUrl: "https://platform.openai.com/api-keys",
    dynamicDiscovery: true,
    fallbackModels: [],
  },
];

function cloneDefinition(
  definition: ProviderDefinition,
): ProviderDefinition {
  return {
    ...definition,
    fallbackModels: definition.fallbackModels.map((entry) => ({
      ...entry,
      capabilities: [...entry.capabilities],
    })),
  };
}

export function mergeModelCapabilities(
  discovered: ProviderCapability[],
  official: ProviderCapability[],
) {
  const capabilities = new Set([...discovered, ...official]);
  return capabilityOrder.filter((capability) =>
    capabilities.has(capability),
  );
}

export function listProviderDefinitions() {
  return providerDefinitions.map(cloneDefinition);
}

export function getProviderDefinition(slug: string) {
  const definition = providerDefinitions.find(
    (provider) => provider.slug === slug,
  );
  if (!definition) {
    throw new ProviderError(
      "invalid_endpoint",
      `Unsupported provider: ${slug}`,
    );
  }
  return cloneDefinition(definition);
}

export function findOfficialModel(
  providerSlug: string,
  modelId: string,
) {
  return getProviderDefinition(providerSlug).fallbackModels.find(
    (entry) => entry.modelId === modelId,
  );
}
