import "server-only";

import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { LanguageModel } from "ai";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { DeepSeekMode } from "@/lib/ai/deepseek-mode";
import type { DeepSeekModelId } from "@/lib/ai/deepseek-provider";
import { getDeepSeekLanguageModel } from "@/lib/ai/deepseek-provider";
import { requireCredentialEncryptionEnv } from "@/lib/env";
import { decryptCredential, type EncryptedCredential } from "@/lib/security/credentials";
import type { Database } from "@/lib/supabase/types";

type Client = SupabaseClient<Database>;
type UserCredentialRow = Database["public"]["Tables"]["user_provider_credentials"]["Row"];
type PlatformCredentialRow = Database["public"]["Tables"]["platform_provider_credentials"]["Row"];

type CredentialRow = UserCredentialRow | PlatformCredentialRow;

interface ResolveChatLanguageModelInput {
  client: Client;
  userId: string;
  providerModelId?: string;
  mode: DeepSeekMode;
  providerRequestBody: Record<string, unknown>;
}

export interface ResolvedChatLanguageModel {
  languageModel: LanguageModel;
  modelId: string;
  providerModelId: string | null;
  providerId: string | null;
  providerSlug: string;
  credentialSource: "user" | "platform";
  displayName: string;
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function resolveLegacyDeepSeekSelection(
  providerModelId: string | undefined,
  mode: DeepSeekMode,
): DeepSeekModelId | null {
  if (!providerModelId) {
    return mode === "thinking" ? "deepseek-v4-pro" : "deepseek-v4-flash";
  }

  if (isUuid(providerModelId)) {
    return null;
  }

  const normalized = providerModelId.includes(":")
    ? providerModelId.split(":").at(-1)
    : providerModelId;

  if (normalized === "deepseek-v4-flash" || normalized === "deepseek-v4-pro") {
    return normalized;
  }

  return null;
}

function encryptedCredentialFromRow(row: CredentialRow): EncryptedCredential {
  return {
    encryptedSecret: row.encrypted_secret,
    encryptionNonce: row.encryption_nonce,
    encryptionTag: row.encryption_tag,
    encryptionVersion: row.encryption_version,
    secretFingerprint: row.secret_fingerprint,
    secretLast4: row.secret_last4,
  };
}

function createProviderLanguageModel(input: {
  providerSlug: string;
  apiKey: string;
  baseUrl: string;
  modelId: string;
  requestBody?: Record<string, unknown>;
}) {
  const provider = createOpenAICompatible<string, string, string, string>({
    name: input.providerSlug,
    apiKey: input.apiKey,
    baseURL: input.baseUrl,
    includeUsage: true,
    transformRequestBody: (body) => ({
      ...body,
      ...(input.requestBody ?? {}),
    }),
  });

  return provider(input.modelId);
}

async function loadProviderCredential(input: {
  client: Client;
  userId: string;
  providerId: string;
}) {
  const { data: userCredential, error: userError } = await input.client
    .from("user_provider_credentials")
    .select("*")
    .eq("user_id", input.userId)
    .eq("provider_id", input.providerId)
    .eq("enabled", true)
    .maybeSingle();

  if (userError) throw userError;
  if (userCredential) {
    return { row: userCredential, source: "user" as const };
  }

  const { data: platformCredential, error: platformError } = await input.client
    .from("platform_provider_credentials")
    .select("*")
    .eq("provider_id", input.providerId)
    .eq("enabled", true)
    .maybeSingle();

  if (platformError) throw platformError;
  if (platformCredential) {
    return { row: platformCredential, source: "platform" as const };
  }

  return null;
}

export async function resolveChatLanguageModel({
  client,
  userId,
  providerModelId,
  mode,
  providerRequestBody,
}: ResolveChatLanguageModelInput): Promise<ResolvedChatLanguageModel> {
  const legacyModel = resolveLegacyDeepSeekSelection(providerModelId, mode);

  if (legacyModel || !providerModelId) {
    const modelId = legacyModel ?? (mode === "thinking" ? "deepseek-v4-pro" : "deepseek-v4-flash");
    return {
      languageModel: getDeepSeekLanguageModel(modelId, providerRequestBody),
      modelId,
      providerModelId: null,
      providerId: null,
      providerSlug: "deepseek",
      credentialSource: "platform",
      displayName: modelId === "deepseek-v4-pro" ? "DeepSeek V4 Pro" : "DeepSeek V4 Flash",
    };
  }

  if (!isUuid(providerModelId)) {
    return resolveChatLanguageModel({
      client,
      userId,
      mode,
      providerRequestBody,
    });
  }

  const { data: providerModel, error: modelError } = await client
    .from("ai_provider_models")
    .select("id, provider_id, model_id, display_name, capabilities, admin_enabled, availability")
    .eq("id", providerModelId)
    .eq("admin_enabled", true)
    .neq("availability", "unavailable")
    .maybeSingle();

  if (modelError || !providerModel) {
    return resolveChatLanguageModel({
      client,
      userId,
      mode,
      providerRequestBody,
    });
  }

  const { data: provider, error: providerError } = await client
    .from("ai_providers")
    .select("id, slug, default_base_url")
    .eq("id", providerModel.provider_id)
    .eq("enabled", true)
    .maybeSingle();

  if (providerError || !provider) {
    return resolveChatLanguageModel({
      client,
      userId,
      mode,
      providerRequestBody,
    });
  }

  const credential = await loadProviderCredential({
    client,
    userId,
    providerId: provider.id,
  });

  if (!credential) {
    if (provider.slug === "deepseek") {
      return {
        languageModel: getDeepSeekLanguageModel(providerModel.model_id as DeepSeekModelId, providerRequestBody),
        modelId: providerModel.model_id,
        providerModelId: providerModel.id,
        providerId: provider.id,
        providerSlug: provider.slug,
        credentialSource: "platform",
        displayName: providerModel.display_name,
      };
    }

    return resolveChatLanguageModel({
      client,
      userId,
      mode,
      providerRequestBody,
    });
  }

  const env = requireCredentialEncryptionEnv();
  const apiKey = decryptCredential(encryptedCredentialFromRow(credential.row), env);
  const baseUrl = credential.row.base_url || provider.default_base_url || "https://api.openai.com/v1";

  return {
    languageModel: createProviderLanguageModel({
      providerSlug: provider.slug,
      apiKey,
      baseUrl,
      modelId: providerModel.model_id,
      requestBody: provider.slug === "deepseek" ? providerRequestBody : undefined,
    }),
    modelId: providerModel.model_id,
    providerModelId: providerModel.id,
    providerId: provider.id,
    providerSlug: provider.slug,
    credentialSource: credential.source,
    displayName: providerModel.display_name,
  };
}
