import { mergeModelCapabilities } from "./catalog";
import { fetchProviderJson } from "@/lib/security/provider-url";
import type { DiscoveredModel, ProviderCapability } from "./types";

type FetchProviderJson = typeof fetchProviderJson;

interface DiscoverOpenAICompatibleModelsInput {
  baseUrl: string;
  apiKey: string;
  officialModels?: DiscoveredModel[];
  fetchJson?: FetchProviderJson;
}

interface ProviderModelResponseItem {
  id?: unknown;
  object?: unknown;
  context_window?: unknown;
  contextWindow?: unknown;
  capabilities?: unknown;
}

interface ProviderModelsResponse {
  data?: unknown;
}

function buildModelsUrl(baseUrl: string) {
  return `${baseUrl.replace(/\/+$/, "")}/models`;
}

function isCapability(value: unknown): value is ProviderCapability {
  return ["chat", "reasoning", "vision", "tools", "embedding", "web_search"].includes(
    String(value),
  );
}

function readCapabilities(value: unknown): ProviderCapability[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isCapability);
}

function readContextWindow(item: ProviderModelResponseItem) {
  const value = item.context_window ?? item.contextWindow;
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.trunc(value)
    : undefined;
}

function fallbackToOfficial(officialModels: DiscoveredModel[]) {
  return officialModels.map((model) => ({
    ...model,
    capabilities: [...model.capabilities],
  }));
}

export async function discoverOpenAICompatibleModels({
  baseUrl,
  apiKey,
  officialModels = [],
  fetchJson = fetchProviderJson,
}: DiscoverOpenAICompatibleModelsInput): Promise<DiscoveredModel[]> {
  const officialById = new Map(officialModels.map((model) => [model.modelId, model]));
  const response = (await fetchJson(buildModelsUrl(baseUrl), {
    method: "GET",
    headers: {
      authorization: `Bearer ${apiKey}`,
      accept: "application/json",
    },
  })) as ProviderModelsResponse;

  const items = Array.isArray(response.data) ? response.data : [];
  const models = items
    .map((item): DiscoveredModel | null => {
      const entry = item as ProviderModelResponseItem;
      if (typeof entry.id !== "string" || !entry.id.trim()) {
        return null;
      }

      const modelId = entry.id.trim();
      const official = officialById.get(modelId);
      const discoveredCapabilities = readCapabilities(entry.capabilities);
      const capabilities = mergeModelCapabilities(
        discoveredCapabilities.length ? discoveredCapabilities : ["chat"],
        official?.capabilities ?? [],
      );
      const contextWindow = readContextWindow(entry);

      return {
        modelId,
        displayName: official?.displayName ?? modelId,
        capabilities,
        ...(contextWindow ? { contextWindow } : {}),
        source: "provider_api",
        availability: "available",
      };
    })
    .filter((model): model is DiscoveredModel => Boolean(model));

  return models.length ? models : fallbackToOfficial(officialModels);
}
