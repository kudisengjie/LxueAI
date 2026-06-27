import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { AvailableChatModel } from "@/components/chat/types";
import { requireCredentialEncryptionEnv } from "@/lib/env";
import { getProviderDefinition, listProviderDefinitions } from "@/lib/providers/catalog";
import { discoverOpenAICompatibleModels } from "@/lib/providers/discovery";
import type { DiscoveredModel, ProviderAvailability, ProviderCapability, ProviderKind, ProviderModelSource } from "@/lib/providers/types";
import { encryptCredential, decryptCredential, type EncryptedCredential } from "@/lib/security/credentials";
import { validateProviderBaseUrl } from "@/lib/security/provider-url";
import type { Database } from "@/lib/supabase/types";
import type { ModelSettingsProvider } from "./types";

type Client = SupabaseClient<Database>;

type CredentialStatus = "unverified" | "valid" | "invalid" | "unavailable";

type UserProviderCredentialRow = Database["public"]["Tables"]["user_provider_credentials"]["Row"];
type PlatformProviderCredentialRow = Database["public"]["Tables"]["platform_provider_credentials"]["Row"];
type ProviderCredentialRow = UserProviderCredentialRow | PlatformProviderCredentialRow;

export interface ProviderSettingsRow {
  id: string;
  slug: string;
  display_name: string;
  kind: ProviderKind;
  official_url: string;
  api_key_url: string;
  default_base_url: string | null;
  supports_dynamic_discovery: boolean;
}

export interface ProviderModelSettingsRow {
  id: string;
  provider_id: string;
  model_id: string;
  display_name: string;
  capabilities: ProviderCapability[];
  source: ProviderModelSource;
  admin_enabled: boolean;
  availability: ProviderAvailability;
}

export interface UserCredentialSettingsRow {
  id: string;
  provider_id: string;
  secret_last4: string;
  enabled: boolean;
  last_validation_status: CredentialStatus;
}

export interface CredentialModelSettingsRow {
  id: string;
  user_credential_id: string | null;
  provider_model_id: string;
  provider_id: string;
  model_id: string;
  display_name: string;
  capabilities: ProviderCapability[];
  enabled: boolean;
  discovery_status: ProviderAvailability;
}

export interface BuildModelSettingsStateInput {
  providers: ProviderSettingsRow[];
  providerModels: ProviderModelSettingsRow[];
  userCredentials: UserCredentialSettingsRow[];
  credentialModels: CredentialModelSettingsRow[];
}

function cloneCapabilities(capabilities: ProviderCapability[]) {
  return [...capabilities];
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function buildModelSettingsState({
  providers,
  providerModels,
  userCredentials,
  credentialModels,
}: BuildModelSettingsStateInput): ModelSettingsProvider[] {
  const credentialsByProvider = new Map(
    userCredentials.map((credential) => [credential.provider_id, credential]),
  );
  const credentialModelsByProviderModel = new Map(
    credentialModels
      .filter((model) => model.enabled && model.discovery_status !== "unavailable")
      .map((model) => [model.provider_model_id, model]),
  );
  const providerModelsByProvider = new Map<string, ProviderModelSettingsRow[]>();

  for (const model of providerModels) {
    if (!model.admin_enabled || model.availability === "unavailable") continue;
    const current = providerModelsByProvider.get(model.provider_id) ?? [];
    current.push(model);
    providerModelsByProvider.set(model.provider_id, current);
  }

  return providers.map((provider) => {
    const credential = credentialsByProvider.get(provider.id);
    const models = (providerModelsByProvider.get(provider.id) ?? []).map((model) => {
      const credentialModel = credentialModelsByProviderModel.get(model.id);

      return {
        id: model.id,
        modelId: credentialModel?.model_id ?? model.model_id,
        displayName: credentialModel?.display_name ?? model.display_name,
        capabilities: cloneCapabilities(credentialModel?.capabilities ?? model.capabilities),
        source: credentialModel ? "user" as const : "platform" as const,
        enabled: credentialModel?.enabled ?? model.admin_enabled,
      };
    });

    return {
      id: provider.id,
      slug: provider.slug,
      displayName: provider.display_name,
      kind: provider.kind,
      officialUrl: provider.official_url,
      apiKeyUrl: provider.api_key_url,
      defaultBaseUrl: provider.default_base_url,
      supportsDynamicDiscovery: provider.supports_dynamic_discovery,
      credential: credential
        ? {
            last4: credential.secret_last4,
            status: credential.last_validation_status,
            enabled: credential.enabled,
          }
        : null,
      models,
    };
  });
}

export function buildCatalogModelSettingsState(): ModelSettingsProvider[] {
  return listProviderDefinitions().map((provider) => ({
    id: provider.slug,
    slug: provider.slug,
    displayName: provider.displayName,
    kind: provider.kind,
    officialUrl: provider.officialUrl,
    apiKeyUrl: provider.apiKeyUrl,
    defaultBaseUrl: provider.defaultBaseUrl ?? null,
    supportsDynamicDiscovery: provider.dynamicDiscovery,
    credential: null,
    models: provider.fallbackModels.map((model) => ({
      id: `${provider.slug}:${model.modelId}`,
      modelId: model.modelId,
      displayName: model.displayName,
      capabilities: cloneCapabilities(model.capabilities),
      source: "platform" as const,
      enabled: model.availability !== "unavailable",
    })),
  }));
}

export async function listModelSettings(client: Client, userId: string) {
  const { data: providers, error: providerError } = await client
    .from("ai_providers")
    .select("id, slug, display_name, kind, official_url, api_key_url, default_base_url, supports_dynamic_discovery")
    .eq("enabled", true)
    .eq("user_configurable", true);

  if (providerError || !providers?.length) {
    return buildCatalogModelSettingsState();
  }

  const providerIds = providers.map((provider) => provider.id);
  const [providerModelsResult, credentialsResult] = await Promise.all([
    client
      .from("ai_provider_models")
      .select("id, provider_id, model_id, display_name, capabilities, source, admin_enabled, availability")
      .in("provider_id", providerIds),
    client
      .from("user_provider_credentials")
      .select("id, provider_id, secret_last4, enabled, last_validation_status")
      .eq("user_id", userId),
  ]);

  const userCredentials = credentialsResult.data ?? [];
  const userCredentialIds = userCredentials.map((credential) => credential.id);
  const credentialModelsResult = userCredentialIds.length
    ? await client
        .from("credential_models")
        .select("id, user_credential_id, provider_model_id, provider_id, model_id, display_name, capabilities, enabled, discovery_status")
        .in("user_credential_id", userCredentialIds)
    : { data: [], error: null };

  return buildModelSettingsState({
    providers,
    providerModels: providerModelsResult.data ?? [],
    userCredentials,
    credentialModels: credentialModelsResult.data ?? [],
  });
}

export async function listAvailableChatModels(
  client: Client,
  userId: string,
): Promise<AvailableChatModel[]> {
  const settings = await listModelSettings(client, userId);
  const models = settings.flatMap((provider) =>
    provider.models
      .filter((model) => model.enabled && model.capabilities.includes("chat"))
      .map((model) => ({
        id: model.id,
        displayName: model.displayName,
        source: model.source,
        capabilities: cloneCapabilities(model.capabilities),
      })),
  );

  return models.length
    ? models
    : buildCatalogModelSettingsState()
        .flatMap((provider) => provider.models)
        .filter((model) => model.enabled && model.capabilities.includes("chat"))
        .map((model) => ({
          id: model.id,
          displayName: model.displayName,
          source: model.source,
          capabilities: cloneCapabilities(model.capabilities),
        }));
}

async function getProviderRow(client: Client, providerIdOrSlug: string) {
  const query = client
    .from("ai_providers")
    .select("id, slug, display_name, kind, official_url, api_key_url, default_base_url, supports_dynamic_discovery")
    .eq(isUuid(providerIdOrSlug) ? "id" : "slug", providerIdOrSlug)
    .maybeSingle();
  const { data, error } = await query;
  if (error || !data) {
    throw new Error("Provider is unavailable.");
  }
  return data;
}

function encryptedCredentialToDb(encrypted: EncryptedCredential) {
  return {
    encrypted_secret: encrypted.encryptedSecret,
    encryption_nonce: encrypted.encryptionNonce,
    encryption_tag: encrypted.encryptionTag,
    encryption_version: encrypted.encryptionVersion,
    secret_fingerprint: encrypted.secretFingerprint,
    secret_last4: encrypted.secretLast4,
  };
}

function encryptedCredentialFromRow(row: ProviderCredentialRow): EncryptedCredential {
  return {
    encryptedSecret: row.encrypted_secret,
    encryptionNonce: row.encryption_nonce,
    encryptionTag: row.encryption_tag,
    encryptionVersion: row.encryption_version,
    secretFingerprint: row.secret_fingerprint,
    secretLast4: row.secret_last4,
  };
}

export async function saveUserProviderCredential(input: {
  client: Client;
  userId: string;
  providerId: string;
  apiKey: string;
  baseUrl?: string | null;
}) {
  const provider = await getProviderRow(input.client, input.providerId);
  const baseUrl = await validateProviderBaseUrl(
    input.baseUrl?.trim() || provider.default_base_url || "https://api.openai.com/v1",
  );
  const env = requireCredentialEncryptionEnv();
  const encrypted = encryptCredential(input.apiKey, env);

  const { data, error } = await input.client
    .from("user_provider_credentials")
    .upsert(
      {
        user_id: input.userId,
        provider_id: provider.id,
        ...encryptedCredentialToDb(encrypted),
        base_url: baseUrl,
        enabled: true,
        allow_platform_fallback: true,
        last_validation_status: "unverified",
      },
      { onConflict: "user_id,provider_id" },
    )
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  await discoverUserCredentialModels({
    client: input.client,
    userId: input.userId,
    providerId: provider.id,
  });

  return data;
}

async function loadUserCredential(input: {
  client: Client;
  userId: string;
  providerId: string;
}) {
  const { data, error } = await input.client
    .from("user_provider_credentials")
    .select("*")
    .eq("user_id", input.userId)
    .eq("provider_id", input.providerId)
    .eq("enabled", true)
    .maybeSingle();

  if (error || !data) {
    throw new Error("Provider credential is unavailable.");
  }
  return data;
}

async function upsertDiscoveredModel(input: {
  client: Client;
  providerId: string;
  credentialId: string;
  model: DiscoveredModel;
  discoveryStatus: ProviderAvailability;
}) {
  const now = new Date().toISOString();
  const { data: providerModel, error: providerModelError } = await input.client
    .from("ai_provider_models")
    .upsert(
      {
        provider_id: input.providerId,
        model_id: input.model.modelId,
        display_name: input.model.displayName,
        capabilities: input.model.capabilities,
        context_window: input.model.contextWindow ?? null,
        source: input.model.source,
        availability: input.discoveryStatus,
        admin_enabled: true,
        catalog_version: "user-discovered",
        last_discovered_at: now,
        metadata: {},
      },
      { onConflict: "provider_id,model_id" },
    )
    .select("id")
    .single();

  if (providerModelError) throw providerModelError;

  const { error: credentialModelError } = await input.client
    .from("credential_models")
    .upsert(
      {
        user_credential_id: input.credentialId,
        platform_credential_id: null,
        provider_id: input.providerId,
        provider_model_id: providerModel.id,
        model_id: input.model.modelId,
        display_name: input.model.displayName,
        capabilities: input.model.capabilities,
        context_window: input.model.contextWindow ?? null,
        source: input.model.source,
        metadata: {},
        enabled: true,
        discovery_status: input.discoveryStatus,
        last_checked_at: now,
      },
      { onConflict: "user_credential_id,platform_credential_id,provider_model_id" },
    );

  if (credentialModelError) throw credentialModelError;
}

export async function discoverUserCredentialModels(input: {
  client: Client;
  userId: string;
  providerId: string;
}) {
  const provider = await getProviderRow(input.client, input.providerId);
  const credential = await loadUserCredential(input);
  const env = requireCredentialEncryptionEnv();
  const apiKey = decryptCredential(encryptedCredentialFromRow(credential), env);
  const definition = getProviderDefinition(provider.slug);
  let discoveryStatus: ProviderAvailability = "available";
  let models: DiscoveredModel[];

  try {
    models = provider.supports_dynamic_discovery
      ? await discoverOpenAICompatibleModels({
          baseUrl: credential.base_url || provider.default_base_url || definition.defaultBaseUrl || "https://api.openai.com/v1",
          apiKey,
          officialModels: definition.fallbackModels,
        })
      : definition.fallbackModels;
  } catch {
    discoveryStatus = "unverified";
    models = definition.fallbackModels;
  }

  for (const model of models) {
    await upsertDiscoveredModel({
      client: input.client,
      providerId: provider.id,
      credentialId: credential.id,
      model,
      discoveryStatus,
    });
  }

  const { error } = await input.client
    .from("user_provider_credentials")
    .update({
      last_validation_status: discoveryStatus === "available" ? "valid" : "unavailable",
      last_validated_at: new Date().toISOString(),
    })
    .eq("id", credential.id)
    .eq("user_id", input.userId);

  if (error) throw error;

  return { models, status: discoveryStatus };
}

export async function savePlatformProviderCredential(input: {
  client: Client;
  adminUserId: string;
  providerId: string;
  apiKey: string;
  baseUrl?: string | null;
}) {
  const provider = await getProviderRow(input.client, input.providerId);
  const baseUrl = await validateProviderBaseUrl(
    input.baseUrl?.trim() || provider.default_base_url || "https://api.openai.com/v1",
  );
  const env = requireCredentialEncryptionEnv();
  const encrypted = encryptCredential(input.apiKey, env);

  const { data, error } = await input.client
    .from("platform_provider_credentials")
    .upsert(
      {
        provider_id: provider.id,
        ...encryptedCredentialToDb(encrypted),
        base_url: baseUrl,
        enabled: true,
        allow_fallback: true,
        last_validation_status: "unverified",
        created_by: input.adminUserId,
      },
      { onConflict: "provider_id" },
    )
    .select("*")
    .single();

  if (error) throw error;

  await input.client.from("admin_audit_events").insert({
    admin_user_id: input.adminUserId,
    action: "platform_provider.save_credential",
    target_type: "provider",
    target_id: provider.id,
    safe_metadata: { provider: provider.slug },
  });

  await discoverPlatformCredentialModels({
    client: input.client,
    adminUserId: input.adminUserId,
    providerId: provider.id,
  });

  return data;
}

async function loadPlatformCredential(input: {
  client: Client;
  providerId: string;
}) {
  const { data, error } = await input.client
    .from("platform_provider_credentials")
    .select("*")
    .eq("provider_id", input.providerId)
    .eq("enabled", true)
    .maybeSingle();

  if (error || !data) {
    throw new Error("Platform provider credential is unavailable.");
  }
  return data;
}

async function upsertPlatformDiscoveredModel(input: {
  client: Client;
  providerId: string;
  credentialId: string;
  model: DiscoveredModel;
  discoveryStatus: ProviderAvailability;
}) {
  const now = new Date().toISOString();
  const { data: providerModel, error: providerModelError } = await input.client
    .from("ai_provider_models")
    .upsert(
      {
        provider_id: input.providerId,
        model_id: input.model.modelId,
        display_name: input.model.displayName,
        capabilities: input.model.capabilities,
        context_window: input.model.contextWindow ?? null,
        source: input.model.source,
        availability: input.discoveryStatus,
        admin_enabled: true,
        catalog_version: "platform-discovered",
        last_discovered_at: now,
        metadata: {},
      },
      { onConflict: "provider_id,model_id" },
    )
    .select("id")
    .single();

  if (providerModelError) throw providerModelError;

  const { error: credentialModelError } = await input.client
    .from("credential_models")
    .upsert(
      {
        user_credential_id: null,
        platform_credential_id: input.credentialId,
        provider_id: input.providerId,
        provider_model_id: providerModel.id,
        model_id: input.model.modelId,
        display_name: input.model.displayName,
        capabilities: input.model.capabilities,
        context_window: input.model.contextWindow ?? null,
        source: input.model.source,
        metadata: {},
        enabled: true,
        discovery_status: input.discoveryStatus,
        last_checked_at: now,
      },
      { onConflict: "user_credential_id,platform_credential_id,provider_model_id" },
    );

  if (credentialModelError) throw credentialModelError;
}

export async function discoverPlatformCredentialModels(input: {
  client: Client;
  adminUserId: string;
  providerId: string;
}) {
  const provider = await getProviderRow(input.client, input.providerId);
  const credential = await loadPlatformCredential({ client: input.client, providerId: provider.id });
  const env = requireCredentialEncryptionEnv();
  const apiKey = decryptCredential(encryptedCredentialFromRow(credential), env);
  const definition = getProviderDefinition(provider.slug);
  let discoveryStatus: ProviderAvailability = "available";
  let models: DiscoveredModel[];

  try {
    models = provider.supports_dynamic_discovery
      ? await discoverOpenAICompatibleModels({
          baseUrl: credential.base_url || provider.default_base_url || definition.defaultBaseUrl || "https://api.openai.com/v1",
          apiKey,
          officialModels: definition.fallbackModels,
        })
      : definition.fallbackModels;
  } catch {
    discoveryStatus = "unverified";
    models = definition.fallbackModels;
  }

  for (const model of models) {
    await upsertPlatformDiscoveredModel({
      client: input.client,
      providerId: provider.id,
      credentialId: credential.id,
      model,
      discoveryStatus,
    });
  }

  const { error } = await input.client
    .from("platform_provider_credentials")
    .update({
      last_validation_status: discoveryStatus === "available" ? "valid" : "unavailable",
      last_validated_at: new Date().toISOString(),
    })
    .eq("id", credential.id);

  if (error) throw error;

  await input.client.from("admin_audit_events").insert({
    admin_user_id: input.adminUserId,
    action: "platform_provider.discover_models",
    target_type: "provider",
    target_id: provider.id,
    safe_metadata: { provider: provider.slug, models: models.length, status: discoveryStatus },
  });

  return { models, status: discoveryStatus };
}

