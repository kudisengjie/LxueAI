import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { buildModelSettingsState } from "./service";

describe("buildModelSettingsState", () => {
  it("combines providers, user credentials, official models, and discovered credential models", () => {
    const state = buildModelSettingsState({
      providers: [
        {
          id: "provider-1",
          slug: "deepseek",
          display_name: "DeepSeek",
          kind: "llm",
          official_url: "https://www.deepseek.com/",
          api_key_url: "https://platform.deepseek.com/",
          default_base_url: "https://api.deepseek.com",
          supports_dynamic_discovery: true,
        },
      ],
      providerModels: [
        {
          id: "model-1",
          provider_id: "provider-1",
          model_id: "deepseek-v4-flash",
          display_name: "DeepSeek V4 Flash",
          capabilities: ["chat", "tools"],
          source: "official_catalog",
          admin_enabled: true,
          availability: "unverified",
        },
      ],
      userCredentials: [
        {
          id: "credential-1",
          provider_id: "provider-1",
          secret_last4: "1234",
          enabled: true,
          last_validation_status: "valid",
        },
      ],
      credentialModels: [
        {
          id: "credential-model-1",
          user_credential_id: "credential-1",
          provider_model_id: "model-1",
          provider_id: "provider-1",
          model_id: "deepseek-v4-flash",
          display_name: "DeepSeek V4 Flash",
          capabilities: ["chat", "reasoning", "tools"],
          enabled: true,
          discovery_status: "available",
        },
      ],
    });

    expect(state).toEqual([
      expect.objectContaining({
        id: "provider-1",
        displayName: "DeepSeek",
        credential: { last4: "1234", status: "valid", enabled: true },
        models: [
          {
            id: "model-1",
            modelId: "deepseek-v4-flash",
            displayName: "DeepSeek V4 Flash",
            capabilities: ["chat", "reasoning", "tools"],
            source: "user",
            enabled: true,
          },
        ],
      }),
    ]);
  });
});
