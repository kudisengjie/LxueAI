# LxueAI Multi-Provider Admin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace fixed provider configuration with encrypted user/platform credentials, automatic model discovery, capability routing, a user model-settings page, an administrator backend, and the user-supplied LxueAI branding.

**Architecture:** Keep the existing Next.js App Router, AI SDK, and Supabase application, but insert a server-only provider gateway between chat/tools and provider-specific clients. Store encrypted credentials in service-role-only tables, normalize provider models and errors through adapters, and expose separate user and administrator APIs and pages. Preserve the current evidence, attachment, RAG, and streaming layers while changing how language, vision, embedding, and search clients are resolved.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Vercel AI SDK 6, `@ai-sdk/openai-compatible`, Supabase Auth/Postgres/Storage/pgvector, Node `crypto` and `dns`, Vitest, Testing Library.

---

## File map

### Database and configuration

- Create `supabase/migrations/20260619000000_model_provider_admin.sql`: provider catalog, encrypted credentials, discovered models, preferences, platform policy, usage events, audit events, RLS, grants, and seed providers.
- Modify `.env.example`: add credential-encryption and model-gateway variables; retain legacy variables during migration.
- Modify `src/lib/env.ts`: parse the master key and `ADMIN_EMAILS`.
- Modify `src/lib/supabase/types.ts`: add the new tables and the `chat_sessions.provider_model_id` field.

### Security and authorization

- Create `src/lib/auth/admin.ts` and `src/lib/auth/admin.test.ts`: server-side administrator authorization and bootstrap.
- Create `src/lib/security/credentials.ts` and `src/lib/security/credentials.test.ts`: AES-256-GCM encryption, fingerprinting, masking, and redaction.
- Create `src/lib/security/provider-url.ts` and `src/lib/security/provider-url.test.ts`: HTTPS-only custom provider validation, DNS checks, and redirect-safe fetch.
- Create `src/lib/security/rate-limit.ts` and `src/lib/security/rate-limit.test.ts`: database-backed user/IP/action rate limits.

### Provider system

- Create `src/lib/providers/types.ts`: shared provider, model, credential, routing, and error types.
- Create `src/lib/providers/catalog.ts` and `src/lib/providers/catalog.test.ts`: built-in provider metadata and official fallback models.
- Create `src/lib/providers/errors.ts` and `src/lib/providers/errors.test.ts`: normalized errors and retry policy.
- Create `src/lib/providers/openai-compatible.ts` and `src/lib/providers/openai-compatible.test.ts`: common OpenAI-compatible discovery and AI SDK model construction.
- Create `src/lib/providers/registry.ts`: provider adapter registry.
- Create `src/lib/providers/discovery.ts` and `src/lib/providers/discovery.test.ts`: dynamic discovery plus official-catalog fallback.
- Create `src/lib/providers/repository.ts`: service-role persistence for credentials, discovered models, preferences, policies, usage, and audit.
- Create `src/lib/providers/router.ts` and `src/lib/providers/router.test.ts`: user-first credential resolution and ordered platform fallback.
- Create `src/lib/providers/gateway.ts` and `src/lib/providers/gateway.test.ts`: language, vision, embedding, and search client creation.

### User APIs and UI

- Create `src/app/api/model-settings/route.ts`.
- Create `src/app/api/provider-connections/validate/route.ts`.
- Create `src/app/api/provider-connections/route.ts`.
- Create `src/app/api/provider-connections/[connectionId]/route.ts`.
- Create `src/app/api/provider-connections/[connectionId]/discover/route.ts`.
- Create `src/app/api/model-preferences/route.ts`.
- Create `src/app/api/chat/sessions/[sessionId]/model/route.ts`.
- Create `src/app/settings/models/page.tsx`.
- Create `src/components/model-settings/model-settings-client.tsx`.
- Create `src/components/model-settings/provider-dialog.tsx`.
- Create `src/components/model-settings/model-settings.test.ts`.

### Chat and capabilities

- Modify `src/lib/chat/request.ts`, `src/components/chat/chat-request-body.ts`, and tests: accept `providerModelId` instead of `mode`.
- Modify `src/app/api/chat/route.ts`: resolve gateway route before quota enforcement and streaming.
- Modify `src/lib/chat/orchestrator.ts`: remove DeepSeek-only model selection while preserving evidence/system prompt construction.
- Modify `src/lib/chat/repository.ts`: store stable provider model IDs.
- Modify `src/components/chat/chat-workspace.tsx`, `chat-header.tsx`, `history-sidebar.tsx`, `types.ts`, and tests: load and switch available models.
- Modify `src/lib/tools/index.ts`, `src/lib/ai/embedding.ts`, `src/lib/vision/client.ts`, `src/lib/web/search.ts`, and attachment/knowledge routes: receive resolved capability clients instead of environment-only clients.
- Create `src/lib/web/bocha.ts` and `src/lib/web/bocha.test.ts`.

### Administrator APIs and UI

- Create `src/app/admin/layout.tsx` and `src/app/admin/page.tsx`.
- Create `src/components/admin/admin-dashboard.tsx` and `src/components/admin/admin-dashboard.test.ts`.
- Create administrator routes under `src/app/api/admin`.

### Branding, docs, and verification

- Add `public/lxueai-logo.png` and `public/lxueai-snowflake.png` from the user-supplied files.
- Modify `src/app/layout.tsx`, `src/app/globals.css`, `src/components/chat/history-sidebar.tsx`, `src/components/chat/chat-header.tsx`, and empty-state rendering.
- Modify `README.md`.

---

### Task 1: Add the provider database schema

**Files:**
- Create: `supabase/migrations/20260619000000_model_provider_admin.sql`
- Modify: `src/lib/supabase/types.ts`

- [ ] **Step 1: Add the migration with constrained credential and routing tables**

Create the migration with this structure:

```sql
create table public.ai_providers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  display_name text not null,
  kind text not null check (kind in ('llm', 'search', 'custom')),
  official_url text not null,
  api_key_url text not null,
  default_base_url text,
  enabled boolean not null default true,
  user_configurable boolean not null default true,
  supports_dynamic_discovery boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ai_provider_models (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.ai_providers(id) on delete cascade,
  model_id text not null,
  display_name text not null,
  capabilities text[] not null default '{}',
  context_window integer,
  source text not null check (source in ('provider_api', 'official_catalog')),
  availability text not null default 'unverified'
    check (availability in ('available', 'unverified', 'unavailable')),
  admin_enabled boolean not null default true,
  catalog_version text not null,
  last_discovered_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider_id, model_id)
);

create table public.platform_provider_credentials (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.ai_providers(id) on delete cascade,
  encrypted_secret text not null,
  encryption_nonce text not null,
  encryption_tag text not null,
  encryption_version integer not null default 1,
  secret_fingerprint text not null,
  secret_last4 text not null,
  base_url text,
  enabled boolean not null default true,
  allow_fallback boolean not null default true,
  last_validated_at timestamptz,
  last_validation_status text not null default 'unverified'
    check (last_validation_status in ('unverified', 'valid', 'invalid', 'unavailable')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_provider_credentials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider_id uuid not null references public.ai_providers(id) on delete cascade,
  encrypted_secret text not null,
  encryption_nonce text not null,
  encryption_tag text not null,
  encryption_version integer not null default 1,
  secret_fingerprint text not null,
  secret_last4 text not null,
  base_url text,
  enabled boolean not null default true,
  allow_platform_fallback boolean not null default true,
  last_validated_at timestamptz,
  last_validation_status text not null default 'unverified'
    check (last_validation_status in ('unverified', 'valid', 'invalid', 'unavailable')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider_id, secret_fingerprint)
);

create table public.credential_models (
  id uuid primary key default gen_random_uuid(),
  user_credential_id uuid references public.user_provider_credentials(id) on delete cascade,
  platform_credential_id uuid references public.platform_provider_credentials(id) on delete cascade,
  provider_model_id uuid not null references public.ai_provider_models(id) on delete cascade,
  enabled boolean not null default true,
  discovery_status text not null default 'available'
    check (discovery_status in ('available', 'unverified', 'unavailable')),
  last_checked_at timestamptz not null default now(),
  check ((user_credential_id is null) <> (platform_credential_id is null)),
  unique nulls not distinct (user_credential_id, platform_credential_id, provider_model_id)
);

create table public.model_preferences (
  id uuid primary key default gen_random_uuid(),
  scope text not null check (scope in ('user', 'platform')),
  user_id uuid references auth.users(id) on delete cascade,
  capability text not null
    check (capability in ('chat', 'reasoning', 'vision', 'tools', 'embedding', 'web_search')),
  provider_model_id uuid not null references public.ai_provider_models(id),
  credential_scope text not null check (credential_scope in ('user_first', 'platform')),
  fallback_order integer not null default 0 check (fallback_order >= 0),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (scope = 'user' and user_id is not null and fallback_order = 0)
    or (scope = 'platform' and user_id is null)
  ),
  unique nulls not distinct (scope, user_id, capability, fallback_order)
);

create table public.ai_platform_settings (
  id boolean primary key default true check (id),
  user_credentials_enabled boolean not null default true,
  custom_openai_enabled boolean not null default true,
  user_key_bypasses_daily_quota boolean not null default true,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

insert into public.ai_platform_settings (id) values (true);

create table public.provider_usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.chat_sessions(id) on delete set null,
  provider_id uuid not null references public.ai_providers(id),
  provider_model_id uuid references public.ai_provider_models(id),
  capability text not null,
  credential_source text not null check (credential_source in ('user', 'platform')),
  status text not null check (status in ('success', 'failed', 'aborted')),
  error_code text,
  duration_ms integer not null default 0 check (duration_ms >= 0),
  input_tokens integer,
  output_tokens integer,
  created_at timestamptz not null default now()
);

create table public.admin_audit_events (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid not null references auth.users(id),
  action text not null,
  target_type text not null,
  target_id text,
  safe_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.api_rate_limit_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  ip_hash text not null,
  action text not null,
  created_at timestamptz not null default now()
);

alter table public.chat_sessions
  add column provider_model_id uuid references public.ai_provider_models(id);

create index ai_provider_models_provider_idx
  on public.ai_provider_models(provider_id, admin_enabled, availability);
create index user_provider_credentials_owner_idx
  on public.user_provider_credentials(user_id, enabled);
create index provider_usage_events_user_created_idx
  on public.provider_usage_events(user_id, created_at desc);
create index admin_audit_events_created_idx
  on public.admin_audit_events(created_at desc);
create index api_rate_limit_events_window_idx
  on public.api_rate_limit_events(action, ip_hash, user_id, created_at desc);

alter table public.ai_providers enable row level security;
alter table public.ai_provider_models enable row level security;
alter table public.platform_provider_credentials enable row level security;
alter table public.user_provider_credentials enable row level security;
alter table public.credential_models enable row level security;
alter table public.model_preferences enable row level security;
alter table public.ai_platform_settings enable row level security;
alter table public.provider_usage_events enable row level security;
alter table public.admin_audit_events enable row level security;
alter table public.api_rate_limit_events enable row level security;

create policy "enabled providers are readable"
  on public.ai_providers for select to authenticated using (enabled);
create policy "enabled models are readable"
  on public.ai_provider_models for select to authenticated
  using (admin_enabled and availability <> 'unavailable');
create policy "users read own preferences"
  on public.model_preferences for select to authenticated
  using (scope = 'user' and user_id = auth.uid());
create policy "users read own provider usage"
  on public.provider_usage_events for select to authenticated
  using (user_id = auth.uid());

grant select on public.ai_providers, public.ai_provider_models to authenticated;
grant select on public.model_preferences, public.provider_usage_events to authenticated;

grant select, insert, update, delete on
  public.ai_providers,
  public.ai_provider_models,
  public.platform_provider_credentials,
  public.user_provider_credentials,
  public.credential_models,
  public.model_preferences,
  public.ai_platform_settings,
  public.provider_usage_events,
  public.admin_audit_events,
  public.api_rate_limit_events
to service_role;

insert into public.ai_providers
  (slug, display_name, kind, official_url, api_key_url, default_base_url, supports_dynamic_discovery)
values
  ('deepseek', 'DeepSeek', 'llm', 'https://www.deepseek.com/', 'https://platform.deepseek.com/', 'https://api.deepseek.com', true),
  ('kimi', 'Kimi', 'llm', 'https://www.kimi.com/', 'https://platform.kimi.com/', 'https://api.moonshot.cn/v1', true),
  ('zhipu', '智谱', 'llm', 'https://www.bigmodel.cn/', 'https://open.bigmodel.cn/usercenter/apikeys', 'https://open.bigmodel.cn/api/paas/v4', true),
  ('minimax', 'MiniMax', 'llm', 'https://www.minimaxi.com/', 'https://platform.minimaxi.com/user-center/basic-information/interface-key', 'https://api.minimaxi.com/v1', true),
  ('hunyuan', '腾讯混元', 'llm', 'https://hunyuan.tencent.com/', 'https://console.cloud.tencent.com/hunyuan/api-key', 'https://api.hunyuan.cloud.tencent.com/v1', true),
  ('qwen', '阿里千问', 'llm', 'https://tongyi.aliyun.com/', 'https://bailian.console.aliyun.com/', 'https://dashscope.aliyuncs.com/compatible-mode/v1', true),
  ('mimo', '小米 MiMo', 'llm', 'https://mimo.mi.com/', 'https://mimo.mi.com/', 'https://api.xiaomimimo.com/v1', true),
  ('tavily', 'Tavily', 'search', 'https://tavily.com/', 'https://app.tavily.com/', 'https://api.tavily.com', false),
  ('bocha', '博查', 'search', 'https://open.bochaai.com/', 'https://open.bochaai.com/', 'https://api.bochaai.com/v1', false),
  ('custom-openai', '自定义 OpenAI-compatible', 'custom', 'https://platform.openai.com/docs/api-reference', 'https://platform.openai.com/api-keys', null, true);

with model_seed(provider_slug, model_id, display_name, capabilities) as (
  values
    ('deepseek', 'deepseek-v4-flash', 'DeepSeek V4 Flash', array['chat','tools']::text[]),
    ('deepseek', 'deepseek-v4-pro', 'DeepSeek V4 Pro', array['chat','reasoning','tools']::text[]),
    ('kimi', 'kimi-k2.6', 'Kimi K2.6', array['chat','reasoning','vision','tools']::text[]),
    ('zhipu', 'glm-5.2', 'GLM-5.2', array['chat','reasoning','tools']::text[]),
    ('zhipu', 'glm-5v-turbo', 'GLM-5V Turbo', array['chat','reasoning','vision','tools']::text[]),
    ('zhipu', 'embedding-3', 'Embedding-3', array['embedding']::text[]),
    ('minimax', 'MiniMax-M3', 'MiniMax M3', array['chat','reasoning','tools']::text[]),
    ('minimax', 'MiniMax-M2.7-highspeed', 'MiniMax M2.7 Highspeed', array['chat','reasoning','tools']::text[]),
    ('hunyuan', 'hunyuan-turbos-latest', '混元 TurboS', array['chat','tools']::text[]),
    ('hunyuan', 'hunyuan-vision', '混元 Vision', array['chat','vision']::text[]),
    ('qwen', 'qwen-plus', 'Qwen Plus', array['chat','tools']::text[]),
    ('mimo', 'mimo-v2.5', 'MiMo V2.5', array['chat','reasoning','tools']::text[]),
    ('mimo', 'mimo-v2.5-pro', 'MiMo V2.5 Pro', array['chat','reasoning','tools']::text[])
)
insert into public.ai_provider_models
  (provider_id, model_id, display_name, capabilities, source, availability, catalog_version)
select
  provider.id,
  seed.model_id,
  seed.display_name,
  seed.capabilities,
  'official_catalog',
  'unverified',
  '2026-06-19'
from model_seed seed
join public.ai_providers provider on provider.slug = seed.provider_slug;

create trigger ai_providers_set_updated_at
  before update on public.ai_providers
  for each row execute function public.set_updated_at();
create trigger ai_provider_models_set_updated_at
  before update on public.ai_provider_models
  for each row execute function public.set_updated_at();
create trigger platform_provider_credentials_set_updated_at
  before update on public.platform_provider_credentials
  for each row execute function public.set_updated_at();
create trigger user_provider_credentials_set_updated_at
  before update on public.user_provider_credentials
  for each row execute function public.set_updated_at();
create trigger model_preferences_set_updated_at
  before update on public.model_preferences
  for each row execute function public.set_updated_at();
```

- [ ] **Step 2: Add matching Supabase TypeScript table types**

Extend `Database["public"]["Tables"]` with one `Row`/`Insert`/`Update` block per table in the SQL migration. Use SQL snake-case names without renaming. Add:

```ts
provider_model_id: string | null;
```

to `chat_sessions.Row`, and:

```ts
provider_model_id?: string | null;
```

to `chat_sessions.Insert` and `chat_sessions.Update`. Model credential columns remain server-side types; no public DTO may reuse a database `Row` type.

- [ ] **Step 3: Verify schema/type consistency**

Run:

```powershell
npm run typecheck
Select-String -Path supabase\migrations\20260619000000_model_provider_admin.sql -Pattern "user_provider_credentials|provider_model_id|admin_audit_events"
```

Expected: typecheck passes and all three schema names are found.

- [ ] **Step 4: Commit**

```powershell
git add supabase/migrations/20260619000000_model_provider_admin.sql src/lib/supabase/types.ts
git commit -m "feat: add multi-provider database schema"
```

---

### Task 2: Add administrator authorization and environment parsing

**Files:**
- Modify: `.env.example`
- Modify: `src/lib/env.ts`
- Create: `src/lib/auth/admin.ts`
- Create: `src/lib/auth/admin.test.ts`

- [ ] **Step 1: Write failing authorization tests**

```ts
import { describe, expect, it, vi } from "vitest";
import { parseAdminEmails, resolveAdminAccess } from "./admin";

describe("admin access", () => {
  it("normalizes the ADMIN_EMAILS allowlist", () => {
    expect(parseAdminEmails(" Owner@Example.com,ops@example.com ")).toEqual([
      "owner@example.com",
      "ops@example.com",
    ]);
  });

  it("allows a database administrator or bootstrap email", async () => {
    const readRole = vi.fn().mockResolvedValue("user");
    expect(
      await resolveAdminAccess({
        user: { id: "u1", email: "owner@example.com" },
        adminEmails: ["owner@example.com"],
        readRole,
      }),
    ).toEqual({ allowed: true, bootstrap: true });

    readRole.mockResolvedValue("admin");
    expect(
      await resolveAdminAccess({
        user: { id: "u2", email: "member@example.com" },
        adminEmails: [],
        readRole,
      }),
    ).toEqual({ allowed: true, bootstrap: false });
  });
});
```

- [ ] **Step 2: Run the test and verify failure**

Run: `npm test -- src/lib/auth/admin.test.ts`

Expected: FAIL because `src/lib/auth/admin.ts` does not exist.

- [ ] **Step 3: Implement the authorization helper**

```ts
import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/supabase/server";

export function parseAdminEmails(value = process.env.ADMIN_EMAILS ?? "") {
  return [...new Set(value.split(",").map((item) => item.trim().toLowerCase()).filter(Boolean))];
}

export async function resolveAdminAccess(input: {
  user: { id: string; email?: string | null };
  adminEmails: string[];
  readRole(userId: string): Promise<string | null>;
}) {
  const role = await input.readRole(input.user.id);
  if (role === "admin") return { allowed: true, bootstrap: false };
  const bootstrap = Boolean(
    input.user.email &&
      input.adminEmails.includes(input.user.email.toLowerCase()),
  );
  return { allowed: bootstrap, bootstrap };
}

export async function requireAdminUser() {
  const user = await getCurrentUser();
  if (!user) throw new AdminAccessError(401);

  const admin = createSupabaseAdminClient();
  const access = await resolveAdminAccess({
    user,
    adminEmails: parseAdminEmails(),
    readRole: async (userId) => {
      const { data } = await admin.from("profiles").select("role").eq("id", userId).maybeSingle();
      return data?.role ?? null;
    },
  });

  if (!access.allowed) throw new AdminAccessError(403);
  if (access.bootstrap) {
    await admin.from("profiles").update({ role: "admin" }).eq("id", user.id);
  }
  return user;
}

export class AdminAccessError extends Error {
  constructor(readonly status: 401 | 403) {
    super(status === 401 ? "Unauthorized" : "Forbidden");
  }
}
```

- [ ] **Step 4: Add credential configuration**

Add to `.env.example`:

```bash
MODEL_CREDENTIALS_MASTER_KEY=
MODEL_CREDENTIALS_KEY_VERSION=1
ADMIN_EMAILS=
```

Add to `src/lib/env.ts`:

```ts
export function requireCredentialEncryptionEnv() {
  const encodedKey = process.env.MODEL_CREDENTIALS_MASTER_KEY;
  const version = Number(process.env.MODEL_CREDENTIALS_KEY_VERSION ?? "1");
  if (!encodedKey || !Number.isInteger(version) || version < 1) {
    throw new Error("Missing or invalid credential encryption environment.");
  }
  const key = Buffer.from(encodedKey, "base64");
  if (key.length !== 32) {
    throw new Error("MODEL_CREDENTIALS_MASTER_KEY must decode to 32 bytes.");
  }
  return { key, version };
}
```

- [ ] **Step 5: Run tests and typecheck**

Run:

```powershell
npm test -- src/lib/auth/admin.test.ts
npm run typecheck
```

Expected: PASS.

- [ ] **Step 6: Commit**

```powershell
git add .env.example src/lib/env.ts src/lib/auth/admin.ts src/lib/auth/admin.test.ts
git commit -m "feat: add server-side admin authorization"
```

---

### Task 3: Encrypt and redact provider credentials

**Files:**
- Create: `src/lib/security/credentials.ts`
- Create: `src/lib/security/credentials.test.ts`

- [ ] **Step 1: Write failing crypto tests**

```ts
import { describe, expect, it } from "vitest";
import {
  decryptCredential,
  encryptCredential,
  maskCredential,
  redactSecrets,
} from "./credentials";

const key = Buffer.alloc(32, 7);

describe("provider credential security", () => {
  it("round-trips AES-GCM ciphertext without storing plaintext", () => {
    const encrypted = encryptCredential("sk-secret-7X2A", { key, version: 1 });
    expect(encrypted.encryptedSecret).not.toContain("sk-secret");
    expect(decryptCredential(encrypted, { key })).toBe("sk-secret-7X2A");
    expect(encrypted.secretLast4).toBe("7X2A");
  });

  it("masks and redacts secrets", () => {
    expect(maskCredential("sk-secret-7X2A")).toBe("sk-••••7X2A");
    expect(redactSecrets("Authorization: Bearer sk-secret-7X2A")).not.toContain(
      "sk-secret-7X2A",
    );
  });
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- src/lib/security/credentials.test.ts`

Expected: FAIL because the module does not exist.

- [ ] **Step 3: Implement AES-256-GCM and safe display metadata**

```ts
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export interface EncryptedCredential {
  encryptedSecret: string;
  encryptionNonce: string;
  encryptionTag: string;
  encryptionVersion: number;
  secretFingerprint: string;
  secretLast4: string;
}

export function encryptCredential(
  secret: string,
  input: { key: Buffer; version: number },
): EncryptedCredential {
  const normalized = secret.trim();
  if (normalized.length < 8) throw new Error("Credential is too short.");
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", input.key, nonce);
  const encrypted = Buffer.concat([cipher.update(normalized, "utf8"), cipher.final()]);
  return {
    encryptedSecret: encrypted.toString("base64"),
    encryptionNonce: nonce.toString("base64"),
    encryptionTag: cipher.getAuthTag().toString("base64"),
    encryptionVersion: input.version,
    secretFingerprint: createHash("sha256").update(normalized).digest("hex"),
    secretLast4: normalized.slice(-4),
  };
}

export function decryptCredential(
  encrypted: EncryptedCredential,
  input: { key: Buffer },
) {
  const decipher = createDecipheriv(
    "aes-256-gcm",
    input.key,
    Buffer.from(encrypted.encryptionNonce, "base64"),
  );
  decipher.setAuthTag(Buffer.from(encrypted.encryptionTag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted.encryptedSecret, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

export function maskCredential(secret: string) {
  return `${secret.slice(0, 3)}••••${secret.slice(-4)}`;
}

export function redactSecrets(value: string) {
  return value
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/\bsk-[A-Za-z0-9_-]{8,}\b/g, "sk-[REDACTED]");
}
```

- [ ] **Step 4: Run tests**

Run: `npm test -- src/lib/security/credentials.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/security/credentials.ts src/lib/security/credentials.test.ts
git commit -m "feat: encrypt provider credentials"
```

---

### Task 4: Harden custom provider URLs against SSRF

**Files:**
- Create: `src/lib/security/provider-url.ts`
- Create: `src/lib/security/provider-url.test.ts`
- Create: `src/lib/security/rate-limit.ts`
- Create: `src/lib/security/rate-limit.test.ts`
- Modify: `src/lib/web/url-safety.ts`

- [ ] **Step 1: Write failing DNS and redirect tests**

```ts
import { describe, expect, it, vi } from "vitest";
import { validateProviderBaseUrl } from "./provider-url";

describe("custom provider URL validation", () => {
  it("requires HTTPS and public DNS answers", async () => {
    await expect(
      validateProviderBaseUrl("http://api.example.com/v1", {
        lookup: vi.fn(),
      }),
    ).rejects.toThrow("HTTPS");

    await expect(
      validateProviderBaseUrl("https://api.example.com/v1", {
        lookup: vi.fn().mockResolvedValue([{ address: "127.0.0.1", family: 4 }]),
      }),
    ).rejects.toThrow("public");
  });

  it("accepts a public HTTPS endpoint", async () => {
    await expect(
      validateProviderBaseUrl("https://api.example.com/v1", {
        lookup: vi.fn().mockResolvedValue([{ address: "203.0.113.10", family: 4 }]),
        allowDocumentationRangeForTest: true,
      }),
    ).resolves.toBe("https://api.example.com/v1");
  });
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- src/lib/security/provider-url.test.ts`

Expected: FAIL because the module does not exist.

- [ ] **Step 3: Implement HTTPS, credential, DNS, and IP validation**

```ts
import { lookup as nodeLookup } from "node:dns/promises";
import { isIP } from "node:net";

type Lookup = typeof nodeLookup;

export async function validateProviderBaseUrl(
  value: string,
  options: {
    lookup?: Lookup;
    allowDocumentationRangeForTest?: boolean;
  } = {},
) {
  const url = new URL(value);
  if (url.protocol !== "https:") throw new Error("Provider URL must use HTTPS.");
  if (url.username || url.password) throw new Error("Provider URL cannot contain credentials.");
  if (url.hash || url.search) throw new Error("Provider base URL cannot contain query or fragment.");

  const hostname = url.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
  const answers = isIP(hostname)
    ? [{ address: hostname, family: isIP(hostname) }]
    : await (options.lookup ?? nodeLookup)(hostname, { all: true, verbatim: true });

  if (answers.length === 0) throw new Error("Provider hostname did not resolve.");
  for (const answer of answers) {
    assertPublicAddress(answer.address, options.allowDocumentationRangeForTest);
  }

  url.pathname = url.pathname.replace(/\/+$/, "") || "/";
  return url.toString().replace(/\/$/, "");
}
```

Move the IP-range predicates from `src/lib/web/url-safety.ts` into exported helpers in `provider-url.ts`, cover IPv4-mapped IPv6, and keep `normalizePublicHttpUrl` for public citation links.

- [ ] **Step 4: Add a guarded fetch helper**

Add a `fetchProviderJson` helper that:

- validates the initial URL,
- uses `redirect: "manual"`,
- allows at most two redirects,
- validates every redirect target,
- aborts after 15 seconds,
- rejects bodies above 2 MB.

Use this signature:

```ts
export async function fetchProviderJson(
  url: string,
  init: RequestInit,
  dependencies: { fetch?: typeof fetch; lookup?: Lookup } = {},
): Promise<unknown>
```

- [ ] **Step 5: Add database-backed rate limiting**

Add this failing test:

```ts
import { describe, expect, it } from "vitest";
import { isRateLimitExceeded, rateLimitPolicies } from "./rate-limit";

describe("rate limits", () => {
  it("blocks the next request when the window count reached the policy maximum", () => {
    expect(
      isRateLimitExceeded(
        rateLimitPolicies.providerValidation.maxRequests,
        rateLimitPolicies.providerValidation,
      ),
    ).toBe(true);
    expect(
      isRateLimitExceeded(
        rateLimitPolicies.providerValidation.maxRequests - 1,
        rateLimitPolicies.providerValidation,
      ),
    ).toBe(false);
  });
});
```

Add database-backed rate-limit policy:

```ts
export const rateLimitPolicies = {
  chat: { windowMs: 60_000, maxRequests: 20 },
  providerValidation: { windowMs: 10 * 60_000, maxRequests: 8 },
  providerDiscovery: { windowMs: 10 * 60_000, maxRequests: 12 },
  adminMutation: { windowMs: 60_000, maxRequests: 30 },
} as const;

export function isRateLimitExceeded(
  count: number,
  policy: { maxRequests: number },
) {
  return count >= policy.maxRequests;
}

export async function enforceRateLimit(input: {
  client: SupabaseClient<Database>;
  action: keyof typeof rateLimitPolicies;
  userId?: string;
  ip: string;
  now?: Date;
}) {
  const policy = rateLimitPolicies[input.action];
  const now = input.now ?? new Date();
  const salt = process.env.RATE_LIMIT_HASH_SALT;
  if (!salt) throw new Error("Missing RATE_LIMIT_HASH_SALT.");
  const ipHash = createHash("sha256")
    .update(`${salt}:${input.ip}`)
    .digest("hex");
  const since = new Date(now.getTime() - policy.windowMs).toISOString();
  const query = input.client
    .from("api_rate_limit_events")
    .select("id", { count: "exact", head: true })
    .eq("action", input.action)
    .eq("ip_hash", ipHash)
    .gte("created_at", since);
  const scoped = input.userId ? query.eq("user_id", input.userId) : query.is("user_id", null);
  const { count, error } = await scoped;
  if (error) throw error;
  if (isRateLimitExceeded(count ?? 0, policy)) {
    throw new ProviderError("rate_limited", "请求过于频繁，请稍后重试。", 429);
  }
  await input.client.from("api_rate_limit_events").insert({
    user_id: input.userId ?? null,
    ip_hash: ipHash,
    action: input.action,
  });
}
```

Add to `.env.example`:

```bash
RATE_LIMIT_HASH_SALT=
```

- [ ] **Step 6: Run tests**

Run:

```powershell
npm test -- src/lib/security/provider-url.test.ts src/lib/security/rate-limit.test.ts src/lib/web/url-safety.test.ts
npm run typecheck
```

Expected: PASS.

- [ ] **Step 7: Commit**

```powershell
git add .env.example src/lib/security/provider-url.ts src/lib/security/provider-url.test.ts src/lib/security/rate-limit.ts src/lib/security/rate-limit.test.ts src/lib/web/url-safety.ts src/lib/web/url-safety.test.ts
git commit -m "feat: secure custom provider endpoints"
```

---

### Task 5: Define the provider catalog, types, and errors

**Files:**
- Create: `src/lib/providers/types.ts`
- Create: `src/lib/providers/catalog.ts`
- Create: `src/lib/providers/catalog.test.ts`
- Create: `src/lib/providers/errors.ts`
- Create: `src/lib/providers/errors.test.ts`

- [ ] **Step 1: Write failing catalog and retry tests**

```ts
import { describe, expect, it } from "vitest";
import { getProviderDefinition, mergeModelCapabilities } from "./catalog";
import { ProviderError, shouldRetryProviderError } from "./errors";

describe("provider catalog", () => {
  it("contains the approved providers and excludes Baidu Qianfan", () => {
    expect(getProviderDefinition("deepseek").defaultBaseUrl).toBe("https://api.deepseek.com");
    expect(() => getProviderDefinition("qianfan")).toThrow();
  });

  it("merges API metadata with official capabilities", () => {
    expect(
      mergeModelCapabilities(["chat"], ["chat", "reasoning", "tools"]),
    ).toEqual(["chat", "reasoning", "tools"]);
  });
});

describe("provider retries", () => {
  it("retries only transient errors once", () => {
    expect(shouldRetryProviderError(new ProviderError("provider_timeout"), 0)).toBe(true);
    expect(shouldRetryProviderError(new ProviderError("invalid_credential"), 0)).toBe(false);
    expect(shouldRetryProviderError(new ProviderError("provider_timeout"), 1)).toBe(false);
  });
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- src/lib/providers/catalog.test.ts src/lib/providers/errors.test.ts`

Expected: FAIL because the modules do not exist.

- [ ] **Step 3: Implement shared types**

```ts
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

export interface ProviderCredentialInput {
  apiKey: string;
  baseUrl: string;
}

export interface DiscoveredModel {
  modelId: string;
  displayName: string;
  capabilities: ProviderCapability[];
  contextWindow?: number;
  source: "provider_api" | "official_catalog";
  availability: "available" | "unverified" | "unavailable";
}

export interface ProviderDefinition {
  slug: string;
  displayName: string;
  kind: "llm" | "search" | "custom";
  officialUrl: string;
  apiKeyUrl: string;
  defaultBaseUrl?: string;
  dynamicDiscovery: boolean;
  fallbackModels: DiscoveredModel[];
}
```

- [ ] **Step 4: Implement the official fallback catalog**

Seed these verified initial entries:

```ts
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
      model("deepseek-v4-flash", ["chat", "tools"]),
      model("deepseek-v4-pro", ["chat", "reasoning", "tools"]),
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
      model("kimi-k2.6", ["chat", "reasoning", "vision", "tools"]),
    ],
  },
  {
    slug: "zhipu",
    displayName: "智谱",
    kind: "llm",
    officialUrl: "https://www.bigmodel.cn/",
    apiKeyUrl: "https://open.bigmodel.cn/usercenter/apikeys",
    defaultBaseUrl: "https://open.bigmodel.cn/api/paas/v4",
    dynamicDiscovery: true,
    fallbackModels: [
      model("glm-5.2", ["chat", "reasoning", "tools"]),
      model("glm-5v-turbo", ["chat", "reasoning", "vision", "tools"]),
      model("embedding-3", ["embedding"]),
    ],
  },
  {
    slug: "minimax",
    displayName: "MiniMax",
    kind: "llm",
    officialUrl: "https://www.minimaxi.com/",
    apiKeyUrl: "https://platform.minimaxi.com/user-center/basic-information/interface-key",
    defaultBaseUrl: "https://api.minimaxi.com/v1",
    dynamicDiscovery: true,
    fallbackModels: [
      model("MiniMax-M3", ["chat", "reasoning", "tools"]),
      model("MiniMax-M2.7-highspeed", ["chat", "reasoning", "tools"]),
    ],
  },
  {
    slug: "hunyuan",
    displayName: "腾讯混元",
    kind: "llm",
    officialUrl: "https://hunyuan.tencent.com/",
    apiKeyUrl: "https://console.cloud.tencent.com/hunyuan/api-key",
    defaultBaseUrl: "https://api.hunyuan.cloud.tencent.com/v1",
    dynamicDiscovery: true,
    fallbackModels: [
      model("hunyuan-turbos-latest", ["chat", "tools"]),
      model("hunyuan-vision", ["chat", "vision"]),
    ],
  },
  {
    slug: "qwen",
    displayName: "阿里千问",
    kind: "llm",
    officialUrl: "https://tongyi.aliyun.com/",
    apiKeyUrl: "https://bailian.console.aliyun.com/",
    defaultBaseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    dynamicDiscovery: true,
    fallbackModels: [model("qwen-plus", ["chat", "tools"])],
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
      model("mimo-v2.5", ["chat", "reasoning", "tools"]),
      model("mimo-v2.5-pro", ["chat", "reasoning", "tools"]),
    ],
  },
  searchProvider("tavily", "Tavily", "https://tavily.com/", "https://app.tavily.com/", "https://api.tavily.com"),
  searchProvider("bocha", "博查", "https://open.bochaai.com/", "https://open.bochaai.com/", "https://api.bochaai.com/v1"),
  {
    slug: "custom-openai",
    displayName: "自定义 OpenAI-compatible",
    kind: "custom",
    officialUrl: "https://platform.openai.com/docs/api-reference",
    apiKeyUrl: "https://platform.openai.com/api-keys",
    dynamicDiscovery: true,
    fallbackModels: [],
  },
];
```

The `model` helper must set `source: "official_catalog"` and `availability: "unverified"`.

- [ ] **Step 5: Implement normalized provider errors**

```ts
export class ProviderError extends Error {
  constructor(
    readonly code: ProviderErrorCode,
    message = code,
    readonly status?: number,
    readonly cause?: unknown,
  ) {
    super(message);
  }
}

export function shouldRetryProviderError(error: ProviderError, retries: number) {
  return retries < 1 && ["rate_limited", "provider_timeout", "provider_unavailable"].includes(error.code);
}
```

- [ ] **Step 6: Run tests and commit**

Run:

```powershell
npm test -- src/lib/providers/catalog.test.ts src/lib/providers/errors.test.ts
npm run typecheck
```

Expected: PASS.

```powershell
git add src/lib/providers
git commit -m "feat: define provider catalog and errors"
```

---

### Task 6: Implement OpenAI-compatible adapters and discovery

**Files:**
- Create: `src/lib/providers/openai-compatible.ts`
- Create: `src/lib/providers/openai-compatible.test.ts`
- Create: `src/lib/providers/registry.ts`
- Create: `src/lib/providers/discovery.ts`
- Create: `src/lib/providers/discovery.test.ts`

- [ ] **Step 1: Write failing model-discovery tests**

```ts
import { describe, expect, it, vi } from "vitest";
import { discoverProviderModels } from "./discovery";

describe("model discovery", () => {
  it("normalizes /models results and merges official capabilities", async () => {
    const fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        data: [{ id: "deepseek-v4-pro", object: "model", owned_by: "deepseek" }],
      }), { status: 200 }),
    );
    const result = await discoverProviderModels({
      providerSlug: "deepseek",
      credential: { apiKey: "sk-valid-key", baseUrl: "https://api.deepseek.com" },
      fetch,
    });
    expect(result[0]).toMatchObject({
      modelId: "deepseek-v4-pro",
      capabilities: ["chat", "reasoning", "tools"],
      source: "provider_api",
    });
  });

  it("falls back to the official catalog when /models is unsupported", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response("not found", { status: 404 }));
    const result = await discoverProviderModels({
      providerSlug: "kimi",
      credential: { apiKey: "sk-valid-key", baseUrl: "https://api.moonshot.cn/v1" },
      fetch,
    });
    expect(result.map((item) => item.modelId)).toContain("kimi-k2.6");
  });
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- src/lib/providers/discovery.test.ts`

Expected: FAIL.

- [ ] **Step 3: Implement common discovery and model creation**

`openai-compatible.ts` must:

- call `${baseUrl}/models` with Bearer authentication,
- parse `{ data: [{ id }] }`,
- validate credentials through discovery,
- construct language models with `createOpenAICompatible`,
- support provider request-body transforms for DeepSeek and Kimi thinking.

Use:

```ts
export function createOpenAICompatibleLanguageModel(input: {
  providerSlug: string;
  apiKey: string;
  baseUrl: string;
  modelId: string;
  requestBody?: Record<string, unknown>;
}) {
  const provider = createOpenAICompatible({
    name: input.providerSlug,
    apiKey: input.apiKey,
    baseURL: input.baseUrl,
    includeUsage: true,
    transformRequestBody: (body) => ({ ...body, ...input.requestBody }),
  });
  return provider(input.modelId);
}
```

`discovery.ts` must return API results when valid and catalog results on 404/405 or invalid response shape. It must not fall back on 401/403.

- [ ] **Step 4: Implement the registry**

```ts
export const providerRegistry = new Map(
  listProviderDefinitions()
    .filter((definition) => definition.kind !== "search")
    .map((definition) => [
      definition.slug,
      createOpenAICompatibleAdapter(definition),
    ]),
);

export function requireProviderAdapter(slug: string) {
  const adapter = providerRegistry.get(slug);
  if (!adapter) throw new ProviderError("invalid_endpoint", `Unsupported provider: ${slug}`);
  return adapter;
}
```

Search providers are registered later with dedicated adapters.

- [ ] **Step 5: Run tests and commit**

Run:

```powershell
npm test -- src/lib/providers/openai-compatible.test.ts src/lib/providers/discovery.test.ts
npm run typecheck
```

Expected: PASS.

```powershell
git add src/lib/providers
git commit -m "feat: discover OpenAI-compatible models"
```

---

### Task 7: Add credential and model repositories

**Files:**
- Create: `src/lib/providers/repository.ts`
- Create: `src/lib/providers/repository.test.ts`

- [ ] **Step 1: Write failing serialization tests**

Test repository mappers without a live database:

```ts
import { describe, expect, it } from "vitest";
import { toPublicConnection } from "./repository";

describe("provider repository serialization", () => {
  it("never includes encrypted credential fields", () => {
    const result = toPublicConnection({
      id: "c1",
      provider_id: "p1",
      enabled: true,
      secret_last4: "7X2A",
      last_validation_status: "valid",
      last_validated_at: "2026-06-19T00:00:00.000Z",
      base_url: "https://api.example.com/v1",
      encrypted_secret: "ciphertext",
      encryption_nonce: "nonce",
      encryption_tag: "tag",
      encryption_version: 1,
      secret_fingerprint: "hash",
      allow_platform_fallback: true,
      user_id: "u1",
      created_at: "2026-06-19T00:00:00.000Z",
      updated_at: "2026-06-19T00:00:00.000Z",
    });
    expect(result).not.toHaveProperty("encrypted_secret");
    expect(result.maskedKey).toBe("••••7X2A");
  });
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- src/lib/providers/repository.test.ts`

Expected: FAIL.

- [ ] **Step 3: Implement service-role-only repository functions**

Add focused functions:

```ts
export async function saveUserConnection(...): Promise<PublicProviderConnection>
export async function updateUserConnection(...): Promise<PublicProviderConnection>
export async function deleteUserConnection(...)
export async function listUserConnections(...)
export async function loadDecryptedUserCredential(...)
export async function saveDiscoveredModels(...)
export async function syncOfficialCatalog(...)
export async function replaceCredentialModelSelections(...)
export async function listAvailableModelsForUser(...)
export async function getModelPreferences(...)
export async function replaceUserPreferences(...)
export async function replacePlatformRoutes(...)
export async function recordProviderUsage(...)
export async function recordAdminAudit(...)
```

All user functions must include `.eq("user_id", userId)`; decrypted credential loaders must be server-only and return plaintext only to the caller.

- [ ] **Step 4: Run tests and commit**

Run:

```powershell
npm test -- src/lib/providers/repository.test.ts
npm run typecheck
```

Expected: PASS.

```powershell
git add src/lib/providers/repository.ts src/lib/providers/repository.test.ts
git commit -m "feat: persist provider connections and models"
```

---

### Task 8: Add user connection and preference APIs

**Files:**
- Create: `src/app/api/model-settings/route.ts`
- Create: `src/app/api/provider-connections/validate/route.ts`
- Create: `src/app/api/provider-connections/route.ts`
- Create: `src/app/api/provider-connections/[connectionId]/route.ts`
- Create: `src/app/api/provider-connections/[connectionId]/discover/route.ts`
- Create: `src/app/api/model-preferences/route.ts`
- Create: `src/app/api/chat/sessions/[sessionId]/model/route.ts`
- Create: `src/lib/providers/schemas.ts`
- Create: `src/lib/providers/schemas.test.ts`

- [ ] **Step 1: Write failing request-schema tests**

```ts
import { describe, expect, it } from "vitest";
import { createConnectionSchema, preferenceSchema } from "./schemas";

describe("provider API schemas", () => {
  it("requires a key and selected discovered models", () => {
    expect(createConnectionSchema.safeParse({
      providerSlug: "deepseek",
      apiKey: "short",
      modelIds: [],
    }).success).toBe(false);
  });

  it("accepts one user default per capability", () => {
    expect(preferenceSchema.safeParse({
      preferences: [{ capability: "chat", providerModelId: crypto.randomUUID() }],
    }).success).toBe(true);
  });
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- src/lib/providers/schemas.test.ts`

Expected: FAIL.

- [ ] **Step 3: Implement strict Zod schemas**

```ts
export const validateConnectionSchema = z.object({
  providerSlug: z.string().min(2).max(60),
  apiKey: z.string().min(8).max(500),
  baseUrl: z.string().url().optional(),
}).strict();

export const createConnectionSchema = validateConnectionSchema.extend({
  modelIds: z.array(z.string().min(1).max(160)).min(1).max(100),
  allowPlatformFallback: z.boolean().default(true),
}).strict();

export const preferenceSchema = z.object({
  preferences: z.array(z.object({
    capability: z.enum(["chat", "reasoning", "vision", "tools", "embedding", "web_search"]),
    providerModelId: z.string().uuid(),
  })).max(6),
}).strict();
```

- [ ] **Step 4: Implement validate and create routes**

`POST /api/provider-connections/validate`:

1. authenticate,
2. enforce `providerValidation` rate limit,
3. validate custom URL when needed,
4. discover models without persistence,
5. return provider metadata and discovered models.

`POST /api/provider-connections`:

1. authenticate,
2. enforce `providerValidation` rate limit and repeat validation/discovery,
3. reject selected IDs not in the discovered result,
4. encrypt API Key,
5. save connection and selections,
6. return only `toPublicConnection`.

Use a shared response helper:

```ts
function apiError(error: unknown) {
  if (error instanceof ProviderError) {
    const status = error.code === "invalid_credential" ? 401
      : error.code === "unsafe_endpoint" ? 400
      : error.code === "rate_limited" ? 429
      : 502;
    return Response.json({ error: error.message, code: error.code }, { status });
  }
  return Response.json({ error: "Provider request failed." }, { status: 500 });
}
```

- [ ] **Step 5: Implement update, delete, rediscovery, preferences, and session model routes**

Every route must:

- authenticate the current user,
- verify ownership using `user_id`,
- never return encrypted columns,
- verify selected models belong to the user's available model set.

Rediscovery also enforces the `providerDiscovery` policy. Resolve the IP from the first trusted value in `x-forwarded-for`, falling back to `"unknown"`; hash it before persistence.

- [ ] **Step 6: Run tests and route typecheck**

Run:

```powershell
npm test -- src/lib/providers/schemas.test.ts src/lib/providers/discovery.test.ts
npm run typecheck
npm run lint
```

Expected: PASS.

- [ ] **Step 7: Commit**

```powershell
git add src/app/api/model-settings src/app/api/provider-connections src/app/api/model-preferences src/app/api/chat/sessions src/lib/providers/schemas.ts src/lib/providers/schemas.test.ts
git commit -m "feat: add user provider configuration APIs"
```

---

### Task 9: Implement routing, quota source, and provider gateway

**Files:**
- Create: `src/lib/providers/router.ts`
- Create: `src/lib/providers/router.test.ts`
- Create: `src/lib/providers/gateway.ts`
- Create: `src/lib/providers/gateway.test.ts`
- Modify: `src/lib/usage/quota.ts`
- Modify: `src/lib/usage/quota.test.ts`

- [ ] **Step 1: Write failing routing tests**

```ts
import { describe, expect, it } from "vitest";
import { resolveProviderCandidates } from "./router";

describe("provider routing", () => {
  it("prefers a session model and the user's credential", () => {
    const result = resolveProviderCandidates({
      requestedModelId: "model-user",
      userDefaultModelId: "model-default",
      platformRoutes: ["model-platform", "model-backup"],
      available: [
        { providerModelId: "model-user", credentialSource: "platform" },
        { providerModelId: "model-user", credentialSource: "user" },
        { providerModelId: "model-backup", credentialSource: "platform" },
      ],
    });
    expect(result[0]).toMatchObject({
      providerModelId: "model-user",
      credentialSource: "user",
    });
  });
});
```

Add quota tests:

```ts
expect(shouldConsumeDailyMessageQuota("user")).toBe(false);
expect(shouldConsumeDailyMessageQuota("platform")).toBe(true);
```

- [ ] **Step 2: Run and verify failure**

Run:

```powershell
npm test -- src/lib/providers/router.test.ts src/lib/usage/quota.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Implement pure routing**

The router returns ordered candidates and never decrypts credentials:

```ts
export interface ProviderRouteCandidate {
  providerModelId: string;
  credentialSource: "user" | "platform";
}

export function resolveProviderCandidates(input: {
  requestedModelId?: string;
  userDefaultModelId?: string;
  platformRoutes: string[];
  available: ProviderRouteCandidate[];
}) {
  const modelOrder = [
    input.requestedModelId,
    input.userDefaultModelId,
    ...input.platformRoutes,
  ].filter((value, index, all): value is string => Boolean(value) && all.indexOf(value) === index);

  return modelOrder.flatMap((modelId) =>
    input.available
      .filter((item) => item.providerModelId === modelId)
      .sort((a, b) => sourceRank(a.credentialSource) - sourceRank(b.credentialSource)),
  );
}

function sourceRank(source: "user" | "platform") {
  return source === "user" ? 0 : 1;
}
```

- [ ] **Step 4: Implement gateway resolution and limited failover**

`gateway.ts` must:

1. load candidate metadata,
2. decrypt only the candidate currently being attempted,
3. create the registered adapter client,
4. retry a transient provider failure once,
5. proceed to the next candidate only when fallback is allowed,
6. emit the actual credential source and model used.

Use:

```ts
export interface ResolvedGatewayModel {
  model: LanguageModel;
  providerId: string;
  providerModelId: string;
  modelId: string;
  credentialSource: "user" | "platform";
  sendReasoning: boolean;
}
```

- [ ] **Step 5: Implement quota-source helpers**

```ts
export function shouldConsumeDailyMessageQuota(
  source: "user" | "platform",
) {
  return source === "platform";
}
```

The gateway must expose the resolved source before streaming starts so `/api/chat` can check quota before a platform call.

- [ ] **Step 6: Run tests and commit**

Run:

```powershell
npm test -- src/lib/providers/router.test.ts src/lib/providers/gateway.test.ts src/lib/usage/quota.test.ts
npm run typecheck
```

Expected: PASS.

```powershell
git add src/lib/providers/router.ts src/lib/providers/router.test.ts src/lib/providers/gateway.ts src/lib/providers/gateway.test.ts src/lib/usage/quota.ts src/lib/usage/quota.test.ts
git commit -m "feat: route user and platform models"
```

---

### Task 10: Route chat through the gateway

**Files:**
- Modify: `src/lib/chat/request.ts`
- Modify: `src/lib/chat/request.test.ts`
- Modify: `src/components/chat/chat-request-body.ts`
- Modify: `src/components/chat/chat-request-body.test.ts`
- Modify: `src/lib/chat/orchestrator.ts`
- Modify: `src/lib/chat/orchestrator.test.ts`
- Modify: `src/lib/chat/repository.ts`
- Modify: `src/app/api/chat/route.ts`

- [ ] **Step 1: Change failing chat request tests**

```ts
expect(chatRequestSchema.parse({
  messages: [message],
  sessionId,
  providerModelId,
  attachmentIds: [],
  useKnowledge: true,
  useWeb: false,
})).toMatchObject({ providerModelId });

expect(() => chatRequestSchema.parse({
  messages: [message],
  sessionId,
  mode: "thinking",
})).toThrow();
```

- [ ] **Step 2: Run tests and verify failure**

Run:

```powershell
npm test -- src/lib/chat/request.test.ts src/components/chat/chat-request-body.test.ts
```

Expected: FAIL because `mode` is still required.

- [ ] **Step 3: Replace product mode with provider model ID**

Update schemas and request bodies:

```ts
export const chatRequestSchema = z.object({
  messages: z.array(z.custom<UIMessage>()).min(1).max(100),
  sessionId: z.string().uuid(),
  providerModelId: z.string().uuid().optional(),
  attachmentIds: z.array(z.string().uuid()).max(4).default([]),
  useKnowledge: z.boolean().default(true),
  useWeb: z.boolean().default(false),
}).strict();
```

`buildChatGenerationConfig` now accepts only evidence and returns the system prompt; provider-specific request options belong to adapters.

- [ ] **Step 4: Rewrite chat route resolution order**

Before quota enforcement:

```ts
const route = await resolveChatGatewayModel({
  admin,
  userId,
  sessionId: requestedSessionId,
  requestedProviderModelId: providerModelId,
});

if (
  shouldConsumeDailyMessageQuota(route.credentialSource) &&
  !usage.canSendMessage
) {
  return jsonError("今日消息额度已用完。", 429, { usage });
}
```

Pass `route.model` to `streamText`. Record:

- provider ID,
- provider model ID,
- credential source,
- duration,
- tokens,
- normalized error,
- whether fallback occurred.

Only record `MESSAGE_EVENT_TYPE` when `credentialSource === "platform"`.

- [ ] **Step 5: Persist the stable model selection**

`ensureChatSession` inserts `provider_model_id`; session listing joins `ai_provider_models` and returns display name and capabilities. Keep legacy `model` populated during migration for backward compatibility.

- [ ] **Step 6: Run chat tests**

Run:

```powershell
npm test -- src/lib/chat src/lib/providers src/lib/usage
npm run typecheck
npm run lint
```

Expected: PASS.

- [ ] **Step 7: Commit**

```powershell
git add src/lib/chat src/components/chat/chat-request-body.ts src/components/chat/chat-request-body.test.ts src/app/api/chat/route.ts
git commit -m "feat: send chat through provider gateway"
```

---

### Task 11: Route vision, embeddings, and search through capabilities

**Files:**
- Modify: `src/lib/vision/client.ts`
- Modify: `src/lib/vision/client.test.ts`
- Modify: `src/lib/ai/embedding.ts`
- Modify: `src/lib/ai/embedding.test.ts`
- Modify: `src/lib/web/search.ts`
- Create: `src/lib/web/bocha.ts`
- Create: `src/lib/web/bocha.test.ts`
- Modify: `src/lib/tools/index.ts`
- Modify: `src/app/api/attachments/images/route.ts`
- Modify: `src/app/api/knowledge/upload/route.ts`
- Modify: `src/app/api/knowledge/reindex/route.ts`

- [ ] **Step 1: Write failing Bocha normalization test**

```ts
import { describe, expect, it, vi } from "vitest";
import { createBochaSearchClient } from "./bocha";

it("normalizes Bocha web pages to WebSource", async () => {
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
    webPages: {
      value: [{
        id: "1",
        name: "Result",
        url: "https://example.com/a",
        snippet: "Snippet",
        datePublished: "2026-06-19T00:00:00Z",
      }],
    },
  }), { status: 200 }));
  const client = createBochaSearchClient({ apiKey: "key", fetch });
  await expect(client.search({ query: "test", maxResults: 5 })).resolves.toEqual([
    expect.objectContaining({ title: "Result", url: "https://example.com/a" }),
  ]);
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- src/lib/web/bocha.test.ts`

Expected: FAIL.

- [ ] **Step 3: Implement Bocha client**

POST to `https://api.bochaai.com/v1/web-search` with:

```ts
{
  query: input.query,
  freshness: input.recencyDays ? freshnessFromDays(input.recencyDays) : "noLimit",
  summary: true,
  count: input.maxResults,
}
```

Normalize `webPages.value` into the existing `WebSource` shape.

- [ ] **Step 4: Change capability clients to explicit configuration**

Keep low-level constructors:

```ts
createVisionClient({ apiKey, baseURL, model, fetch })
createEmbeddingClient({ apiKey, baseURL, model, dimensions, fetch })
createTavilySearchClient({ apiKey, baseURL, fetch })
createBochaSearchClient({ apiKey, baseURL, fetch })
```

Remove environment selection from request paths. The gateway resolves the selected capability and injects a configured client into:

```ts
createLxueTools({
  client: admin,
  userId,
  sessionId,
  knowledgeEnabled,
  webEnabled,
  embeddingClient,
  webSearchClient,
  webSearchProvider,
})
```

Attachment routes request a `vision` gateway client; knowledge routes request an `embedding` client.

- [ ] **Step 5: Preserve capability failure semantics**

- no vision route: return 503 and hide upload UI,
- no embedding route: return a clear knowledge configuration error,
- search failure: record normalized failure and tell the model realtime verification failed.

- [ ] **Step 6: Run capability tests and commit**

Run:

```powershell
npm test -- src/lib/vision src/lib/ai/embedding.test.ts src/lib/web src/lib/tools
npm run typecheck
npm run lint
```

Expected: PASS.

```powershell
git add src/lib/vision src/lib/ai/embedding.ts src/lib/ai/embedding.test.ts src/lib/web src/lib/tools/index.ts src/app/api/attachments src/app/api/knowledge
git commit -m "feat: route vision embedding and search capabilities"
```

---

### Task 12: Build the user model-settings page

**Files:**
- Create: `src/app/settings/models/page.tsx`
- Create: `src/components/model-settings/model-settings-client.tsx`
- Create: `src/components/model-settings/provider-dialog.tsx`
- Create: `src/components/model-settings/model-settings.test.ts`
- Modify: `src/app/globals.css`
- Modify: `src/components/chat/workspace-panel.tsx`

- [ ] **Step 1: Write failing static rendering tests**

```ts
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProviderDialog } from "./provider-dialog";

it("renders official link, masked key, and discovered model choices", () => {
  const markup = renderToStaticMarkup(createElement(ProviderDialog, {
    open: true,
    providers: [{
      slug: "deepseek",
      displayName: "DeepSeek",
      apiKeyUrl: "https://platform.deepseek.com/",
      kind: "llm",
    }],
    onClose() {},
    onSaved() {},
  }));
  expect(markup).toContain("前往官网获取 API Key");
  expect(markup).toContain("选择模型");
  expect(markup).not.toContain("输入模型名称");
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- src/components/model-settings/model-settings.test.ts`

Expected: FAIL.

- [ ] **Step 3: Implement the server page**

`page.tsx` authenticates the user, redirects unauthenticated users to `/`, loads `/api/model-settings` data through repository functions, and passes serializable data to the client.

- [ ] **Step 4: Implement the three-step dialog**

State machine:

```ts
type DialogStep = "provider" | "credential" | "models";
type ValidationState = "idle" | "validating" | "success" | "error";
```

Requirements:

- API Key remains only in component memory,
- custom provider shows Base URL,
- validation calls `/api/provider-connections/validate`,
- discovered models render as checkboxes,
- save resubmits the in-memory API Key to `/api/provider-connections`,
- modal uses `position: fixed; inset: 0; display: grid; place-items: center`.

- [ ] **Step 5: Implement settings cards and preferences**

Render:

- capability defaults for chat, vision, embedding, and web search,
- connected provider cards,
- user/platform source badges,
- refresh, update, disable, and delete actions.

Add a link from `WorkspacePanel` settings to `/settings/models`.

- [ ] **Step 6: Add responsive CSS**

Use dedicated classes:

```css
.settings-shell { min-height: 100vh; display: grid; grid-template-columns: 236px minmax(0, 1fr); }
.provider-dialog-backdrop { position: fixed; inset: 0; z-index: 80; display: grid; place-items: center; padding: 20px; background: rgba(13, 27, 42, .36); }
.provider-dialog { width: min(620px, 100%); max-height: calc(100vh - 40px); overflow: auto; }
@media (max-width: 760px) { .settings-shell { grid-template-columns: 1fr; } }
```

- [ ] **Step 7: Run UI tests and commit**

Run:

```powershell
npm test -- src/components/model-settings/model-settings.test.ts
npm run typecheck
npm run lint
```

Expected: PASS.

```powershell
git add src/app/settings src/components/model-settings src/components/chat/workspace-panel.tsx src/app/globals.css
git commit -m "feat: add user model settings"
```

---

### Task 13: Add model selection to chat

**Files:**
- Modify: `src/app/page.tsx`
- Modify: `src/components/chat/chat-workspace.tsx`
- Modify: `src/components/chat/chat-header.tsx`
- Modify: `src/components/chat/history-sidebar.tsx`
- Modify: `src/components/chat/types.ts`
- Modify: `src/components/chat/chat-components.test.ts`

- [ ] **Step 1: Write failing model-selector rendering test**

```ts
const markup = renderToStaticMarkup(createElement(ChatHeader, {
  selectedModelId: "m1",
  models: [{
    id: "m1",
    displayName: "DeepSeek V4 Flash",
    source: "user",
    capabilities: ["chat", "tools"],
  }],
  onModelChange: noop,
  onOpenHistory: noop,
  onOpenSettings: noop,
}));
expect(markup).toContain("DeepSeek V4 Flash");
expect(markup).toContain("用户密钥");
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- src/components/chat/chat-components.test.ts`

Expected: FAIL because `ChatHeader` still accepts `mode`.

- [ ] **Step 3: Replace the mode switch with an available-model selector**

Define:

```ts
export interface AvailableChatModel {
  id: string;
  displayName: string;
  source: "user" | "platform";
  capabilities: ProviderCapability[];
}
```

`ChatWorkspace`:

- receives `availableModels` and `defaultModelId`,
- inherits the default for new chats,
- loads the session's model for existing chats,
- calls `PUT /api/chat/sessions/[sessionId]/model` when changed,
- submits `providerModelId` in chat requests.

- [ ] **Step 4: Update history labels**

Stop deriving labels from `model.includes("pro")`; use the joined display name returned by `listRecentSessions`.

- [ ] **Step 5: Run tests and commit**

Run:

```powershell
npm test -- src/components/chat
npm run typecheck
npm run lint
```

Expected: PASS.

```powershell
git add src/app/page.tsx src/components/chat
git commit -m "feat: select models per conversation"
```

---

### Task 14: Build administrator APIs

**Files:**
- Create: `src/app/api/admin/providers/route.ts`
- Create: `src/app/api/admin/providers/[providerId]/route.ts`
- Create: `src/app/api/admin/provider-connections/route.ts`
- Create: `src/app/api/admin/provider-connections/[connectionId]/route.ts`
- Create: `src/app/api/admin/provider-connections/[connectionId]/discover/route.ts`
- Create: `src/app/api/admin/model-routes/route.ts`
- Create: `src/app/api/admin/users/[userId]/role/route.ts`
- Create: `src/app/api/admin/provider-health/route.ts`
- Create: `src/app/api/admin/audit-events/route.ts`
- Create: `src/app/api/admin/policy/route.ts`
- Create: `src/lib/auth/admin-route.ts`
- Create: `src/lib/auth/admin-route.test.ts`

- [ ] **Step 1: Write failing admin route wrapper tests**

```ts
import { describe, expect, it } from "vitest";
import { statusForAdminError } from "./admin-route";
import { AdminAccessError } from "./admin";

it("maps admin authorization errors without leaking details", () => {
  expect(statusForAdminError(new AdminAccessError(401))).toBe(401);
  expect(statusForAdminError(new AdminAccessError(403))).toBe(403);
  expect(statusForAdminError(new Error("database detail"))).toBe(500);
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- src/lib/auth/admin-route.test.ts`

Expected: FAIL.

- [ ] **Step 3: Implement the common admin guard**

```ts
export async function withAdminRoute(
  handler: (user: User) => Promise<Response>,
) {
  try {
    return await handler(await requireAdminUser());
  } catch (error) {
    return Response.json(
      { error: statusForAdminError(error) === 403 ? "Forbidden." : "Admin request failed." },
      { status: statusForAdminError(error) },
    );
  }
}
```

- [ ] **Step 4: Implement administrator mutations**

All mutations must:

- use `withAdminRoute`,
- enforce the `adminMutation` rate limit,
- encrypt platform API keys,
- validate/discover before save,
- record `admin_audit_events`,
- return only safe metadata,
- prevent removing the last administrator role from the current user.

`PUT /api/admin/policy` updates the singleton `ai_platform_settings` row and writes an audit event.

- [ ] **Step 5: Implement health and audit reads**

Health response contains provider/model, validation state, last success/failure, failure rate, and latency. It must not contain prompts, replies, or credential fields.

- [ ] **Step 6: Run tests and commit**

Run:

```powershell
npm test -- src/lib/auth
npm run typecheck
npm run lint
```

Expected: PASS.

```powershell
git add src/app/api/admin src/lib/auth
git commit -m "feat: add provider admin APIs"
```

---

### Task 15: Build the administrator interface

**Files:**
- Create: `src/app/admin/layout.tsx`
- Create: `src/app/admin/page.tsx`
- Create: `src/components/admin/admin-dashboard.tsx`
- Create: `src/components/admin/admin-dashboard.test.ts`
- Modify: `src/app/globals.css`

- [ ] **Step 1: Write failing dashboard rendering test**

```ts
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminDashboard } from "./admin-dashboard";

it("renders provider, route, policy, role, health, and audit sections", () => {
  const markup = renderToStaticMarkup(createElement(AdminDashboard, {
    initialData: emptyAdminData(),
  }));
  for (const label of [
    "服务与模型",
    "能力默认值",
    "用户 API 策略",
    "用户与角色",
    "用量与健康状态",
    "安全审计",
  ]) {
    expect(markup).toContain(label);
  }
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- src/components/admin/admin-dashboard.test.ts`

Expected: FAIL.

- [ ] **Step 3: Implement protected layout and server page**

`layout.tsx` calls `requireAdminUser()` and redirects forbidden users to `/`. `page.tsx` loads initial administrator data through repositories.

- [ ] **Step 4: Implement dashboard sections**

Use one client component with focused child sections:

- platform connections and discovery,
- ordered capability routes,
- user API policy,
- user roles,
- provider health,
- audit event list.

Reuse `ProviderDialog` in `scope="platform"` mode, but call administrator endpoints.

- [ ] **Step 5: Add responsive styles**

Desktop uses a sidebar and two-column content; below 900px the dashboard becomes one column. Credential dialogs retain fixed viewport centering.

- [ ] **Step 6: Run tests and commit**

Run:

```powershell
npm test -- src/components/admin/admin-dashboard.test.ts
npm run typecheck
npm run lint
```

Expected: PASS.

```powershell
git add src/app/admin src/components/admin src/app/globals.css
git commit -m "feat: add model administration dashboard"
```

---

### Task 16: Replace branding with the supplied assets

**Files:**
- Create binary: `public/lxueai-logo.png`
- Create binary: `public/lxueai-snowflake.png`
- Modify: `src/app/layout.tsx`
- Modify: `src/app/globals.css`
- Modify: `src/components/chat/history-sidebar.tsx`
- Modify: `src/components/chat/chat-header.tsx`
- Modify: `src/components/chat/message-list.tsx`

- [ ] **Step 1: Copy the approved source files**

Run:

```powershell
Copy-Item -LiteralPath 'E:\图片\零雪LxueAI\LxueAI_透明背景1.png' -Destination 'E:\codex\LxueAI\public\lxueai-logo.png'
Copy-Item -LiteralPath 'E:\图片\雪花浅蓝.png' -Destination 'E:\codex\LxueAI\public\lxueai-snowflake.png'
```

Expected: both files exist in `public`.

- [ ] **Step 2: Replace old references**

Set metadata:

```ts
export const metadata: Metadata = {
  title: "零雪AI",
  description: "零雪AI 智能工作台",
  icons: { icon: "/lxueai-logo.png" },
};
```

Use `/lxueai-logo.png` in the sidebar, login/empty state, and `/lxueai-snowflake.png` as the low-opacity chat background. Remove `Snowflake` as the header brand icon and use a small `Image`.

- [ ] **Step 3: Verify no old generated branding remains**

Run:

```powershell
Get-ChildItem -Recurse -File src,public | Select-String -Pattern 'lxue-crystal.svg'
```

Expected: no matches.

- [ ] **Step 4: Run checks and commit**

Run:

```powershell
npm run typecheck
npm run lint
```

Expected: PASS.

```powershell
git add public/lxueai-logo.png public/lxueai-snowflake.png src/app/layout.tsx src/app/globals.css src/components/chat
git commit -m "feat: apply supplied LxueAI branding"
```

---

### Task 17: Add integration coverage and documentation

**Files:**
- Create: `src/lib/providers/integration.test.ts`
- Modify: `README.md`
- Modify: `.env.example`

- [ ] **Step 1: Write mocked end-to-end service tests**

Cover:

```ts
import { describe, expect, it } from "vitest";
import { encryptCredential } from "@/lib/security/credentials";
import { shouldConsumeDailyMessageQuota } from "@/lib/usage/quota";
import { resolveProviderCandidates } from "./router";

describe("provider connection workflow", () => {
  it("validates, discovers, saves, routes, and records a user-key call", async () => {
    const encrypted = encryptCredential("sk-user-secret-7X2A", {
      key: Buffer.alloc(32, 7),
      version: 1,
    });
    const saved = {
      providerModelId: "model-user",
      credentialSource: "user" as const,
      encrypted,
    };
    const candidates = resolveProviderCandidates({
      requestedModelId: "model-user",
      platformRoutes: ["model-platform"],
      available: [
        saved,
        {
          providerModelId: "model-platform",
          credentialSource: "platform" as const,
        },
      ],
    });

    expect(encrypted.encryptedSecret).not.toContain("sk-user-secret");
    expect(candidates[0]).toMatchObject({
      providerModelId: "model-user",
      credentialSource: "user",
    });
    expect(shouldConsumeDailyMessageQuota(candidates[0].credentialSource)).toBe(false);
  });

  it("falls back to a platform route and consumes platform quota", async () => {
    const candidates = resolveProviderCandidates({
      requestedModelId: "model-user",
      platformRoutes: ["model-platform"],
      available: [
        {
          providerModelId: "model-user",
          credentialSource: "user" as const,
        },
        {
          providerModelId: "model-platform",
          credentialSource: "platform" as const,
        },
      ],
    });
    const attempted = candidates.filter(
      (candidate) => candidate.credentialSource !== "user",
    );

    expect(attempted[0]).toMatchObject({
      providerModelId: "model-platform",
      credentialSource: "platform",
    });
    expect(shouldConsumeDailyMessageQuota(attempted[0].credentialSource)).toBe(true);
  });
});
```

Implement with typed in-memory repository fakes, not a live Supabase project.

- [ ] **Step 2: Run focused integration tests**

Run: `npm test -- src/lib/providers/integration.test.ts`

Expected: PASS.

- [ ] **Step 3: Update README**

Document:

- the multi-provider gateway,
- supported initial providers,
- `MODEL_CREDENTIALS_MASTER_KEY`,
- administrator bootstrap,
- the new migration,
- user settings and `/admin`,
- user-key quota behavior,
- required security properties for custom endpoints,
- removal of fixed environment-only provider behavior.

Generate a key example command:

```powershell
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
```

- [ ] **Step 4: Run the complete automated suite**

Run:

```powershell
npm test
npm run typecheck
npm run lint
npm run build
```

Expected: all commands exit 0.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/providers/integration.test.ts README.md .env.example
git commit -m "test: cover provider administration workflow"
```

---

### Task 18: Perform browser and security verification

**Files:**
- No production files unless verification finds a defect.

- [ ] **Step 1: Start the application**

Run: `npm run dev`

Expected: local development server starts without compilation errors.

- [ ] **Step 2: Verify user model settings**

In a desktop viewport:

1. sign in,
2. open `/settings/models`,
3. add a mocked or development provider,
4. confirm the official link opens in a new tab,
5. verify API Key remains masked after save,
6. refresh the model list,
7. change the chat default,
8. delete the connection and confirm its models disappear.

- [ ] **Step 3: Verify modal positioning and mobile layout**

At 1440×900 and 390×844:

- dialog geometric center matches the viewport center,
- no sidebar offset,
- dialog remains scrollable,
- provider and capability cards do not overflow.

- [ ] **Step 4: Verify chat routing**

- select a user-key model and send a message,
- confirm daily platform message count does not increase,
- force the user connection unavailable,
- confirm the fallback banner appears,
- confirm the platform count increases only for the fallback call,
- switch one session's model and verify another session remains unchanged.

- [ ] **Step 5: Verify administrator boundaries**

- ordinary user receives redirect/403 for `/admin` and `/api/admin/*`,
- administrator can create and disable platform connections,
- no page or network response contains `encrypted_secret`, `encryption_nonce`, or `encryption_tag`,
- audit entries contain only safe metadata.

- [ ] **Step 6: Verify SSRF defenses**

Call validation with:

- `http://example.com/v1`,
- `https://localhost/v1`,
- `https://127.0.0.1/v1`,
- a public URL redirecting to a private address.

Expected: all are rejected before credentials are sent.

- [ ] **Step 7: Run final verification**

Run:

```powershell
git status --short
npm test
npm run typecheck
npm run lint
npm run build
```

Expected: clean intended worktree and all checks pass.

- [ ] **Step 8: Commit any verification-only fixes**

If verification required changes:

```powershell
git add src public README.md .env.example
git commit -m "fix: polish provider administration verification"
```

If no changes were needed, do not create an empty commit.

---

## Execution notes

- Execute in an isolated git worktree created with `superpowers:using-git-worktrees`.
- Use TDD for every TypeScript behavior change: failing focused test, minimal implementation, focused test pass, broader suite.
- Never log API Key input, decrypted credentials, request Authorization headers, or provider response headers.
- Keep legacy environment provider variables only until gateway migration tests pass; remove their runtime use before final verification.
- Before populating or changing fallback model IDs during execution, re-check the linked official provider documentation because model catalogs are time-sensitive.
- Do not add Baidu Qianfan.
- Do not add user-facing manual model-name entry.
