import type { ProviderCapability, ProviderKind } from "@/lib/providers/types";

export interface ModelSettingsModel {
  id: string;
  modelId: string;
  displayName: string;
  capabilities: ProviderCapability[];
  source: "user" | "platform";
  enabled: boolean;
}

export interface ModelSettingsProviderCredential {
  last4: string;
  status: "unverified" | "valid" | "invalid" | "unavailable";
  enabled: boolean;
}

export interface ModelSettingsProvider {
  id: string;
  slug: string;
  displayName: string;
  kind: ProviderKind;
  officialUrl: string;
  apiKeyUrl: string;
  defaultBaseUrl: string | null;
  supportsDynamicDiscovery: boolean;
  credential?: ModelSettingsProviderCredential | null;
  models: ModelSettingsModel[];
}
