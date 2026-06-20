export type ProviderCapability =
  | "chat"
  | "reasoning"
  | "vision"
  | "tools"
  | "embedding"
  | "web_search";

export type ProviderErrorCode =
  | "invalid_credential"
  | "insufficient_permission"
  | "quota_exhausted"
  | "rate_limited"
  | "provider_timeout"
  | "provider_unavailable"
  | "model_unavailable"
  | "invalid_endpoint"
  | "unsafe_endpoint"
  | "discovery_failed"
  | "empty_response";

export type ProviderKind = "llm" | "search" | "custom";
export type ProviderModelSource =
  | "provider_api"
  | "official_catalog";
export type ProviderAvailability =
  | "available"
  | "unverified"
  | "unavailable";
export type CredentialSource = "user" | "platform";

export interface ProviderCredentialInput {
  apiKey: string;
  baseUrl: string;
}

export interface DiscoveredModel {
  modelId: string;
  displayName: string;
  capabilities: ProviderCapability[];
  contextWindow?: number;
  source: ProviderModelSource;
  availability: ProviderAvailability;
}

export interface ProviderDefinition {
  slug: string;
  displayName: string;
  kind: ProviderKind;
  officialUrl: string;
  apiKeyUrl: string;
  defaultBaseUrl?: string;
  dynamicDiscovery: boolean;
  fallbackModels: DiscoveredModel[];
}

export interface ResolvedModelInput {
  providerSlug: string;
  modelId: string;
  apiKey: string;
  baseUrl: string;
  capabilities: ProviderCapability[];
  requestBody?: Record<string, unknown>;
}

export interface ProviderAdapter {
  readonly id: string;
  validateCredential(
    input: ProviderCredentialInput,
  ): Promise<void>;
  discoverModels(
    input: ProviderCredentialInput,
  ): Promise<DiscoveredModel[]>;
  createLanguageModel(input: ResolvedModelInput): unknown;
  createEmbeddingModel?(input: ResolvedModelInput): unknown;
}
