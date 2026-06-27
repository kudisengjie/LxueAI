"use client";

import { CheckCircle2, ExternalLink, KeyRound, RefreshCw, ServerCog, TerminalSquare } from "lucide-react";
import { type FormEvent, useState } from "react";

import { PageHeader, SectionPanel, StatusBadge } from "@/components/workspace/primitives";
import type { ModelSettingsProvider, ModelSettingsProviderCredential } from "@/lib/model-settings/types";
import type { ProviderCapability } from "@/lib/providers/types";

interface ModelSettingsWorkspacePageProps {
  authenticated: boolean;
  configured: boolean;
  providers: ModelSettingsProvider[];
}

const capabilityLabels: Record<ProviderCapability, string> = {
  chat: "对话",
  reasoning: "推理",
  vision: "图片理解",
  tools: "工具调用",
  embedding: "向量",
  web_search: "联网搜索",
};

const statusTone: Record<ModelSettingsProviderCredential["status"], "neutral" | "success" | "warning" | "error"> = {
  unverified: "warning",
  valid: "success",
  invalid: "error",
  unavailable: "neutral",
};

export function ModelSettingsWorkspacePage({
  authenticated,
  configured,
  providers,
}: ModelSettingsWorkspacePageProps) {
  const [busyProviderId, setBusyProviderId] = useState<string | null>(null);
  const [savingProviderId, setSavingProviderId] = useState<string | null>(null);

  async function discoverModels(providerId: string) {
    if (!authenticated || !configured) return;
    setBusyProviderId(providerId);
    try {
      const response = await fetch(`/api/model-settings/providers/${providerId}/discover`, {
        method: "POST",
      });
      if (response.ok) window.location.reload();
    } finally {
      setBusyProviderId(null);
    }
  }

  async function saveCredential(event: FormEvent<HTMLFormElement>, providerId: string) {
    event.preventDefault();
    if (!authenticated || !configured) return;

    const formData = new FormData(event.currentTarget);
    setSavingProviderId(providerId);
    try {
      const response = await fetch("/api/model-settings/providers", {
        method: "POST",
        body: formData,
      });
      if (response.ok) window.location.reload();
    } finally {
      setSavingProviderId(null);
    }
  }

  return (
    <div className="model-settings-page">
      <PageHeader
        eyebrow="Model Settings"
        title="模型与 API"
        description="添加供应商 API Key 后，零雪AI 会自动识别可用模型；用户只需要选择模型，不需要手动填写模型名称。"
        actions={
          configured ? (
            <StatusBadge tone={authenticated ? "success" : "warning"}>
              {authenticated ? "可管理" : "需要登录"}
            </StatusBadge>
          ) : (
            <StatusBadge tone="warning">本地测试</StatusBadge>
          )
        }
      />

      {!configured ? (
        <SectionPanel className="model-local-setup">
          <TerminalSquare aria-hidden="true" size={22} />
          <div>
            <h2>本地 API 测试</h2>
            <p>
              当前没有连接 Supabase，所以页面不会把用户 API Key 保存到数据库。开发测试时请在项目根目录创建 .env.local，并填写 DEEPSEEK_API_KEY；如需接入你上传的 DeepSeek-V4-Pro 权重，请先启动推理服务并把 OpenAI-compatible 地址填入 DEEPSEEK_BASE_URL。
            </p>
            <code>DEEPSEEK_API_KEY=sk-...</code>
          </div>
        </SectionPanel>
      ) : null}

      <div className="model-provider-grid">
        {providers.map((provider) => (
          <SectionPanel className="model-provider-card" key={provider.id}>
            <div className="model-provider-heading">
              <div>
                <div className="model-provider-kind">{provider.kind}</div>
                <h2>{provider.displayName}</h2>
              </div>
              {provider.credential ? (
                <StatusBadge tone={statusTone[provider.credential.status]}>
                  Key · ****{provider.credential.last4}
                </StatusBadge>
              ) : (
                <StatusBadge tone="neutral">未添加 Key</StatusBadge>
              )}
            </div>

            <div className="model-provider-actions">
              <a href={provider.apiKeyUrl} target="_blank" rel="noreferrer">
                <ExternalLink aria-hidden="true" size={15} />
                前往官网获取
              </a>
              <a href={provider.officialUrl} target="_blank" rel="noreferrer">
                <ServerCog aria-hidden="true" size={15} />
                查看官网
              </a>
            </div>

            <form className="model-key-form" onSubmit={(event) => void saveCredential(event, provider.id)}>
              <input type="hidden" name="providerId" value={provider.id} />
              <label>
                API Key
                <input
                  name="apiKey"
                  type="password"
                  autoComplete="off"
                  placeholder="粘贴你的 API Key"
                  disabled={!authenticated || !configured}
                />
              </label>
              <label>
                API Base URL
                <input
                  name="baseUrl"
                  placeholder={provider.defaultBaseUrl ?? "https://api.example.com/v1"}
                  defaultValue={provider.defaultBaseUrl ?? ""}
                  disabled={!authenticated || !configured}
                />
              </label>
              <button className="workspace-logout-button" type="submit" disabled={!authenticated || !configured || savingProviderId === provider.id}>
                <KeyRound aria-hidden="true" size={15} />
                {configured ? (savingProviderId === provider.id ? "保存中" : "保存 Key") : "连接 Supabase 后保存"}
              </button>
            </form>

            <div className="model-discovery-row">
              <button
                className="workspace-logout-button"
                type="button"
                disabled={!authenticated || !configured || busyProviderId === provider.id}
                onClick={() => void discoverModels(provider.id)}
              >
                <RefreshCw aria-hidden="true" size={15} />
                {busyProviderId === provider.id ? "发现中" : "自动发现模型"}
              </button>
              <span>
                {provider.supportsDynamicDiscovery ? "支持 /models 自动识别" : "使用官方目录"}
              </span>
            </div>

            <div className="model-list" aria-label={`${provider.displayName} 模型列表`}>
              {provider.models.length ? (
                provider.models.map((model) => (
                  <div className="model-list-item" key={model.id}>
                    <div>
                      <strong>{model.displayName}</strong>
                      <small>{model.modelId}</small>
                    </div>
                    <div className="model-chip-row">
                      <span className="model-source-chip">{model.source === "user" ? "用户 Key" : "平台 Key"}</span>
                      {model.capabilities.map((capability) => (
                        <span className="model-capability-chip" key={capability}>
                          {capabilityLabels[capability]}
                        </span>
                      ))}
                      {model.enabled ? <CheckCircle2 aria-label="已启用" size={16} /> : null}
                    </div>
                  </div>
                ))
              ) : (
                <p className="workspace-empty-copy">保存 Key 后会显示可选模型。</p>
              )}
            </div>
          </SectionPanel>
        ))}
      </div>
    </div>
  );
}
