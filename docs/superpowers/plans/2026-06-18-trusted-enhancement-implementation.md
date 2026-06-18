# 零雪AI可信增强层 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在现有零雪AI MVP 上实现正确的 DeepSeek 快速/思考模式、Tavily 联网搜索、OpenAI-compatible 图片理解、统一证据上下文和可用的多模态聊天界面。

**Architecture:** DeepSeek 仍负责最终回答；联网搜索、个人知识库和 Vision 服务统一产出 `EvidenceItem`，由聊天编排层加入上下文。Provider 细节、附件存储、搜索适配器和 UI 状态各自隔离，避免 API route 和聊天组件继续膨胀。

**Tech Stack:** Next.js 16 App Router、TypeScript、Vercel AI SDK 6、OpenAI-compatible providers、Supabase Auth/Postgres/Storage/pgvector、Tavily Search API、Vitest、Tailwind CSS。

---

## File Map

### DeepSeek

- `src/lib/ai/deepseek-mode.ts`：产品模式、真实模型和固定请求参数映射。
- `src/lib/ai/deepseek-errors.ts`：Provider 错误分类与重试判断。
- `src/lib/ai/deepseek-provider.ts`：创建带 DeepSeek 请求体转换的 provider。

### Evidence and Search

- `src/lib/evidence/types.ts`：统一证据结构。
- `src/lib/evidence/context.ts`：证据裁剪和 prompt 格式化。
- `src/lib/web/url-safety.ts`：搜索 URL 安全与规范化。
- `src/lib/web/search.ts`：搜索适配器接口和 Tavily 实现。
- `src/lib/web/repository.ts`：保存搜索事件。

### Vision and Attachments

- `src/lib/vision/image-validation.ts`：图片格式、魔数、数量和大小校验。
- `src/lib/vision/client.ts`：OpenAI-compatible Vision 请求和响应解析。
- `src/lib/attachments/repository.ts`：附件数据库和 Storage 访问。
- `src/app/api/attachments/images/route.ts`：图片上传与分析。
- `src/app/api/attachments/images/[attachmentId]/route.ts`：附件删除。

### Chat

- `src/lib/chat/request.ts`：聊天请求 schema。
- `src/lib/chat/orchestrator.ts`：模式、证据、工具和 stream 配置编排。
- `src/app/api/chat/route.ts`：认证、限额、持久化和流响应。

### Frontend

- `src/components/chat/chat-workspace.tsx`：客户端状态与 AI SDK transport。
- `src/components/chat/history-sidebar.tsx`：历史会话。
- `src/components/chat/chat-header.tsx`：快速/思考模式和面板入口。
- `src/components/chat/message-list.tsx`：文本、reasoning、工具和来源。
- `src/components/chat/composer.tsx`：文本、拖拽、粘贴和图片预览。
- `src/components/chat/workspace-panel.tsx`：知识库、工具、额度和登录。
- `src/components/chat/types.ts`：共享前端类型。

---

### Task 0: Commit the Verified MVP Baseline

**Files:**
- Add: all currently untracked MVP files except `docs/superpowers/plans/2026-06-18-trusted-enhancement-implementation.md`

- [ ] **Step 1: Re-run the existing baseline tests**

Run:

```powershell
npm test
```

Expected: `5 passed` test files and `9 passed` tests.

- [ ] **Step 2: Re-run the production build**

Run:

```powershell
npm run build
```

Expected: production build succeeds and lists the existing app routes.

- [ ] **Step 3: Commit the MVP snapshot**

```powershell
git add .env.example .gitignore README.md eslint.config.mjs next-env.d.ts next.config.ts package-lock.json package.json postcss.config.mjs public src supabase tsconfig.json vitest.config.ts
git commit -m "feat: add zero snow ai mvp"
```

Expected: the design and plan commits remain separate from the verified MVP implementation commit.

---

### Task 1: DeepSeek Product Modes and Error Classification

**Files:**
- Create: `src/lib/ai/deepseek-mode.ts`
- Create: `src/lib/ai/deepseek-mode.test.ts`
- Create: `src/lib/ai/deepseek-errors.ts`
- Create: `src/lib/ai/deepseek-errors.test.ts`
- Modify: `src/lib/ai/deepseek-provider.ts`
- Modify: `src/lib/ai/deepseek-provider.test.ts`

- [ ] **Step 1: Write failing mode-mapping tests**

Create `src/lib/ai/deepseek-mode.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildDeepSeekModeConfig } from "./deepseek-mode";

describe("buildDeepSeekModeConfig", () => {
  it("maps fast mode to flash with thinking disabled", () => {
    expect(buildDeepSeekModeConfig("fast", "user-1")).toEqual({
      model: "deepseek-v4-flash",
      temperature: 0.3,
      requestBody: {
        thinking: { type: "disabled" },
        user_id: "user-1",
      },
    });
  });

  it("maps thinking mode to pro without sampling parameters", () => {
    expect(buildDeepSeekModeConfig("thinking", "user-1")).toEqual({
      model: "deepseek-v4-pro",
      requestBody: {
        thinking: { type: "enabled" },
        reasoning_effort: "high",
        user_id: "user-1",
      },
    });
  });
});
```

- [ ] **Step 2: Run the mode test and verify RED**

Run:

```powershell
npm test -- src/lib/ai/deepseek-mode.test.ts
```

Expected: FAIL because `deepseek-mode.ts` does not exist.

- [ ] **Step 3: Implement the mode mapping**

Create `src/lib/ai/deepseek-mode.ts`:

```ts
export const deepSeekModes = ["fast", "thinking"] as const;
export type DeepSeekMode = (typeof deepSeekModes)[number];

export function buildDeepSeekModeConfig(mode: DeepSeekMode, userId: string) {
  if (mode === "thinking") {
    return {
      model: "deepseek-v4-pro" as const,
      requestBody: {
        thinking: { type: "enabled" as const },
        reasoning_effort: "high" as const,
        user_id: userId,
      },
    };
  }

  return {
    model: "deepseek-v4-flash" as const,
    temperature: 0.3,
    requestBody: {
      thinking: { type: "disabled" as const },
      user_id: userId,
    },
  };
}
```

- [ ] **Step 4: Write failing error-classification tests**

Create `src/lib/ai/deepseek-errors.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { classifyDeepSeekError, shouldRetryDeepSeekError } from "./deepseek-errors";

describe("DeepSeek errors", () => {
  it("classifies HTTP failures", () => {
    expect(classifyDeepSeekError({ status: 401 })).toBe("auth_error");
    expect(classifyDeepSeekError({ status: 429 })).toBe("rate_limited");
    expect(classifyDeepSeekError({ status: 503 })).toBe("provider_unavailable");
  });

  it("only retries transient failures", () => {
    expect(shouldRetryDeepSeekError({ status: 429 })).toBe(true);
    expect(shouldRetryDeepSeekError({ status: 503 })).toBe(true);
    expect(shouldRetryDeepSeekError({ status: 401 })).toBe(false);
  });
});
```

- [ ] **Step 5: Run the error test and verify RED**

Run:

```powershell
npm test -- src/lib/ai/deepseek-errors.test.ts
```

Expected: FAIL because `deepseek-errors.ts` does not exist.

- [ ] **Step 6: Implement error classification**

Create `src/lib/ai/deepseek-errors.ts`:

```ts
export type DeepSeekErrorCode =
  | "auth_error"
  | "quota_error"
  | "rate_limited"
  | "provider_timeout"
  | "empty_response"
  | "invalid_tool_call"
  | "provider_unavailable";

interface ProviderFailure {
  status?: number;
  name?: string;
  message?: string;
}

export function classifyDeepSeekError(error: ProviderFailure): DeepSeekErrorCode {
  if (error.status === 401 || error.status === 403) return "auth_error";
  if (error.status === 402) return "quota_error";
  if (error.status === 429) return "rate_limited";
  if (error.name === "AbortError" || /timeout/i.test(error.message ?? "")) return "provider_timeout";
  if (error.status != null && error.status >= 500) return "provider_unavailable";
  if (/tool/i.test(error.message ?? "")) return "invalid_tool_call";
  return "provider_unavailable";
}

export function shouldRetryDeepSeekError(error: ProviderFailure) {
  const code = classifyDeepSeekError(error);
  return code === "rate_limited" || code === "provider_timeout" || code === "provider_unavailable";
}
```

- [ ] **Step 7: Update the provider to accept per-request mode transforms**

Change `createDeepSeekProvider` to accept a `requestBody` object and merge it through `transformRequestBody`:

```ts
export function createDeepSeekProvider(
  input: DeepSeekConfigInput & { requestBody?: Record<string, unknown> } = {},
) {
  const config = getDeepSeekConfig(input);

  return createOpenAICompatible<DeepSeekModelId, string, string, string>({
    name: "deepseek",
    apiKey: config.apiKey,
    baseURL: config.baseURL,
    includeUsage: true,
    transformRequestBody: (body) => ({
      ...body,
      ...input.requestBody,
    }),
  });
}
```

Update `getDeepSeekLanguageModel` to receive both model and request body.

- [ ] **Step 8: Run focused and full tests**

Run:

```powershell
npm test -- src/lib/ai/deepseek-mode.test.ts src/lib/ai/deepseek-errors.test.ts src/lib/ai/deepseek-provider.test.ts
npm test
```

Expected: all focused tests pass; full suite remains green.

- [ ] **Step 9: Commit**

```powershell
git add src/lib/ai
git commit -m "feat: add reliable deepseek modes"
```

---

### Task 2: Unified Evidence Context

**Files:**
- Create: `src/lib/evidence/types.ts`
- Create: `src/lib/evidence/context.ts`
- Create: `src/lib/evidence/context.test.ts`

- [ ] **Step 1: Write failing evidence-budget tests**

Create `src/lib/evidence/context.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildEvidenceContext } from "./context";
import type { EvidenceItem } from "./types";

describe("buildEvidenceContext", () => {
  it("keeps image evidence before knowledge and web evidence", () => {
    const items: EvidenceItem[] = [
      { id: "w1", kind: "web", title: "Web", content: "web evidence", sourceUrl: "https://example.com" },
      { id: "k1", kind: "knowledge", title: "Doc", content: "knowledge evidence" },
      { id: "i1", kind: "image", title: "Image", content: "image evidence" },
    ];

    const result = buildEvidenceContext(items, 200);
    expect(result.indexOf("Image")).toBeLessThan(result.indexOf("Doc"));
    expect(result.indexOf("Doc")).toBeLessThan(result.indexOf("Web"));
  });

  it("does not exceed the character budget", () => {
    const result = buildEvidenceContext(
      [{ id: "i1", kind: "image", title: "Image", content: "x".repeat(500) }],
      120,
    );
    expect(result.length).toBeLessThanOrEqual(120);
  });
});
```

- [ ] **Step 2: Run and verify RED**

Run:

```powershell
npm test -- src/lib/evidence/context.test.ts
```

Expected: FAIL because evidence modules do not exist.

- [ ] **Step 3: Add the evidence type**

Create `src/lib/evidence/types.ts`:

```ts
export interface EvidenceItem {
  id: string;
  kind: "knowledge" | "image" | "web";
  title: string;
  content: string;
  sourceUrl?: string;
  metadata?: Record<string, unknown>;
}
```

- [ ] **Step 4: Implement deterministic evidence formatting**

Create `src/lib/evidence/context.ts`:

```ts
import type { EvidenceItem } from "./types";

const priority = { image: 0, knowledge: 1, web: 2 } as const;

export function buildEvidenceContext(items: EvidenceItem[], maxChars = 9000) {
  const ordered = [...items].sort((a, b) => priority[a.kind] - priority[b.kind]);
  let output = "";

  for (const [index, item] of ordered.entries()) {
    const source = item.sourceUrl ? `\nURL: ${item.sourceUrl}` : "";
    const block = `[${index + 1}] ${item.title} (${item.kind})${source}\n${item.content}\n\n`;
    const remaining = maxChars - output.length;
    if (remaining <= 0) break;
    output += block.slice(0, remaining);
  }

  return output.trimEnd();
}
```

- [ ] **Step 5: Run tests**

Run:

```powershell
npm test -- src/lib/evidence/context.test.ts
```

Expected: PASS.

- [ ] **Step 6: Commit**

```powershell
git add src/lib/evidence
git commit -m "feat: add unified evidence context"
```

---

### Task 3: Safe Tavily Web Search

**Files:**
- Create: `src/lib/web/url-safety.ts`
- Create: `src/lib/web/url-safety.test.ts`
- Create: `src/lib/web/search.ts`
- Create: `src/lib/web/search.test.ts`
- Create: `src/lib/web/repository.ts`
- Modify: `src/lib/tools/index.ts`
- Modify: `.env.example`

- [ ] **Step 1: Write failing URL safety tests**

Create `src/lib/web/url-safety.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { normalizePublicHttpUrl } from "./url-safety";

describe("normalizePublicHttpUrl", () => {
  it("accepts public HTTP URLs and removes fragments", () => {
    expect(normalizePublicHttpUrl("https://example.com/a#part")).toBe("https://example.com/a");
  });

  it("rejects local and private destinations", () => {
    expect(() => normalizePublicHttpUrl("http://127.0.0.1/a")).toThrow();
    expect(() => normalizePublicHttpUrl("http://192.168.1.10/a")).toThrow();
    expect(() => normalizePublicHttpUrl("file:///etc/passwd")).toThrow();
  });
});
```

- [ ] **Step 2: Run and verify RED**

Run:

```powershell
npm test -- src/lib/web/url-safety.test.ts
```

Expected: FAIL because `url-safety.ts` does not exist.

- [ ] **Step 3: Implement URL validation**

Create `src/lib/web/url-safety.ts` with:

```ts
const blockedHosts = new Set(["localhost", "0.0.0.0", "::1"]);

export function normalizePublicHttpUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only HTTP URLs are allowed");
  }

  const host = url.hostname.toLowerCase();
  if (
    blockedHosts.has(host) ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    throw new Error("Private destinations are not allowed");
  }

  url.hash = "";
  return url.toString();
}
```

- [ ] **Step 4: Write failing search normalization tests**

Create `src/lib/web/search.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { createTavilySearchClient } from "./search";

describe("Tavily search", () => {
  it("normalizes, deduplicates, and scores sources", async () => {
    const client = createTavilySearchClient({
      apiKey: "test",
      baseURL: "https://api.tavily.com",
      fetch: async () =>
        new Response(JSON.stringify({
          results: [
            { title: "A", url: "https://example.com/a", content: "DeepSeek V4 release" },
            { title: "A duplicate", url: "https://example.com/a#x", content: "duplicate" },
          ],
        })),
    });

    const result = await client.search({ query: "DeepSeek V4", maxResults: 5 });
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      title: "A",
      url: "https://example.com/a",
    });
    expect(result[0].score).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 5: Run and verify RED**

Run:

```powershell
npm test -- src/lib/web/search.test.ts
```

Expected: FAIL because the search client does not exist.

- [ ] **Step 6: Implement the Tavily adapter**

Create `src/lib/web/search.ts` with exported `WebSource`, `WebSearchClient`, `createTavilySearchClient`, and `createWebSearchClientFromEnv`.

The adapter must:

```ts
await requestFetch(`${baseURL}/search`, {
  method: "POST",
  headers: {
    "content-type": "application/json",
    authorization: `Bearer ${apiKey}`,
  },
  body: JSON.stringify({
    query: input.query,
    max_results: input.maxResults,
    search_depth: "advanced",
    include_answer: false,
    include_raw_content: false,
    ...(input.recencyDays ? { days: input.recencyDays } : {}),
  }),
});
```

Normalize URLs with `normalizePublicHttpUrl`, deduplicate by normalized URL, truncate snippets to 1200 characters, and compute a simple query-token overlap score.

- [ ] **Step 7: Add search event persistence**

Create `src/lib/web/repository.ts`:

```ts
export async function recordWebSearchEvent(client, input) {
  await client.from("web_search_events").insert({
    user_id: input.userId,
    session_id: input.sessionId,
    query: input.query,
    provider: input.provider,
    results: input.results,
    duration_ms: input.durationMs,
    status: input.status,
    error_code: input.errorCode ?? null,
  });
}
```

Use the repository's existing typed Supabase client pattern; do not leave implicit `any`.

- [ ] **Step 8: Add `searchWeb` to the embedded tools**

Extend `LxueToolContext` with `webEnabled: boolean`.

Only expose `searchWeb` when enabled. Its `execute` must:

1. call `createWebSearchClientFromEnv()`;
2. limit results to 6;
3. record success or failure in `web_search_events`;
4. return `{ sources }`.

- [ ] **Step 9: Add search environment variables**

Append to `.env.example`:

```bash
WEB_SEARCH_BASE_URL=https://api.tavily.com
WEB_SEARCH_API_KEY=
WEB_SEARCH_PROVIDER=tavily
WEB_SEARCH_MAX_RESULTS=6
```

- [ ] **Step 10: Run tests and commit**

Run:

```powershell
npm test -- src/lib/web/url-safety.test.ts src/lib/web/search.test.ts
npm run typecheck
```

Expected: PASS.

Commit:

```powershell
git add .env.example src/lib/web src/lib/tools/index.ts
git commit -m "feat: add cited web search tool"
```

---

### Task 4: Vision Validation and Client

**Files:**
- Create: `src/lib/vision/image-validation.ts`
- Create: `src/lib/vision/image-validation.test.ts`
- Create: `src/lib/vision/client.ts`
- Create: `src/lib/vision/client.test.ts`
- Modify: `.env.example`

- [ ] **Step 1: Write failing image-validation tests**

Create `src/lib/vision/image-validation.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { validateImageUpload } from "./image-validation";

describe("validateImageUpload", () => {
  it("accepts PNG bytes with a valid MIME type", () => {
    const bytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(validateImageUpload({ bytes, mimeType: "image/png", size: bytes.length })).toBe("image/png");
  });

  it("rejects MIME spoofing and oversized files", () => {
    expect(() =>
      validateImageUpload({
        bytes: Uint8Array.from([0xff, 0xd8, 0xff]),
        mimeType: "image/png",
        size: 3,
      }),
    ).toThrow("does not match");

    expect(() =>
      validateImageUpload({
        bytes: Uint8Array.from([0xff, 0xd8, 0xff]),
        mimeType: "image/jpeg",
        size: 20,
        maxBytes: 10,
      }),
    ).toThrow("too large");
  });
});
```

- [ ] **Step 2: Run and verify RED**

Run:

```powershell
npm test -- src/lib/vision/image-validation.test.ts
```

Expected: FAIL because validation does not exist.

- [ ] **Step 3: Implement image validation**

Create `src/lib/vision/image-validation.ts`.

Support signatures:

```ts
const signatures = {
  "image/jpeg": [0xff, 0xd8, 0xff],
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  "image/gif": [0x47, 0x49, 0x46, 0x38],
  "image/webp": [0x52, 0x49, 0x46, 0x46],
};
```

For WebP, also verify bytes 8-11 equal `WEBP`. Default maximum size is 8 MB.

- [ ] **Step 4: Write failing Vision client tests**

Create `src/lib/vision/client.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { createVisionClient } from "./client";

describe("Vision client", () => {
  it("parses structured visual evidence", async () => {
    const client = createVisionClient({
      apiKey: "test",
      baseURL: "https://vision.example.com/v1",
      model: "vision-model",
      fetch: async () =>
        new Response(JSON.stringify({
          choices: [{
            message: {
              content: JSON.stringify({
                description: "A chart",
                ocrText: "Revenue 2026",
                objects: ["chart"],
                uncertainties: [],
              }),
            },
          }],
        })),
    });

    await expect(client.analyze({
      mimeType: "image/png",
      base64: "AAAA",
    })).resolves.toMatchObject({ description: "A chart", ocrText: "Revenue 2026" });
  });

  it("rejects empty responses", async () => {
    const client = createVisionClient({
      apiKey: "test",
      baseURL: "https://vision.example.com/v1",
      model: "vision-model",
      fetch: async () => new Response(JSON.stringify({ choices: [] })),
    });

    await expect(client.analyze({ mimeType: "image/png", base64: "AAAA" })).rejects.toThrow("empty");
  });
});
```

- [ ] **Step 5: Run and verify RED**

Run:

```powershell
npm test -- src/lib/vision/client.test.ts
```

Expected: FAIL because the client does not exist.

- [ ] **Step 6: Implement the Vision client**

Create `src/lib/vision/client.ts`.

POST `${baseURL}/chat/completions` with:

```ts
{
  model,
  response_format: { type: "json_object" },
  messages: [{
    role: "user",
    content: [
      {
        type: "text",
        text: "Analyze this image. Return JSON with description, ocrText, objects, and uncertainties.",
      },
      {
        type: "image_url",
        image_url: { url: `data:${mimeType};base64,${base64}` },
      },
    ],
  }],
}
```

Validate the parsed JSON with Zod and reject empty or malformed output.

- [ ] **Step 7: Add Vision environment variables**

Append:

```bash
VISION_BASE_URL=
VISION_API_KEY=
VISION_MODEL=
VISION_MAX_IMAGES=4
VISION_MAX_FILE_BYTES=8388608
```

- [ ] **Step 8: Run tests and commit**

Run:

```powershell
npm test -- src/lib/vision/image-validation.test.ts src/lib/vision/client.test.ts
npm run typecheck
```

Expected: PASS.

Commit:

```powershell
git add .env.example src/lib/vision
git commit -m "feat: add vision preprocessing"
```

---

### Task 5: Attachment and Search Database Migration

**Files:**
- Create: `supabase/migrations/20260618000000_trusted_enhancement.sql`
- Modify: `src/lib/supabase/types.ts`

- [ ] **Step 1: Add the migration**

Create both tables with explicit constraints, indexes, RLS and grants:

```sql
create table public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.chat_sessions(id) on delete cascade,
  message_id uuid references public.chat_messages(id) on delete set null,
  kind text not null default 'image' check (kind = 'image'),
  mime_type text not null,
  byte_size bigint not null check (byte_size > 0),
  storage_path text not null,
  width integer,
  height integer,
  analysis jsonb,
  status text not null default 'uploaded'
    check (status in ('uploaded', 'analyzing', 'ready', 'failed')),
  created_at timestamptz not null default now()
);

create table public.web_search_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.chat_sessions(id) on delete set null,
  query text not null,
  provider text not null,
  results jsonb not null default '[]'::jsonb,
  duration_ms integer not null default 0,
  status text not null check (status in ('success', 'failed')),
  error_code text,
  created_at timestamptz not null default now()
);
```

Add owner indexes, enable RLS, allow owners to select/delete attachments, and allow owners to select search events. Service-role writes remain server-only:

```sql
create index message_attachments_user_session_idx
  on public.message_attachments(user_id, session_id, created_at desc);
create index web_search_events_user_created_idx
  on public.web_search_events(user_id, created_at desc);

alter table public.message_attachments enable row level security;
alter table public.web_search_events enable row level security;

create policy "attachments are user readable"
  on public.message_attachments for select to authenticated
  using (user_id = auth.uid());

create policy "attachments are user deletable"
  on public.message_attachments for delete to authenticated
  using (user_id = auth.uid());

create policy "search events are user readable"
  on public.web_search_events for select to authenticated
  using (user_id = auth.uid());

grant select, delete on public.message_attachments to authenticated;
grant select on public.web_search_events to authenticated;
```

- [ ] **Step 2: Extend the TypeScript database type**

Add `message_attachments` and `web_search_events` to `Database["public"]["Tables"]` with complete `Row`, `Insert`, `Update`, and `Relationships` definitions.

- [ ] **Step 3: Typecheck**

Run:

```powershell
npm run typecheck
```

Expected: PASS.

- [ ] **Step 4: Commit**

```powershell
git add supabase/migrations/20260618000000_trusted_enhancement.sql src/lib/supabase/types.ts
git commit -m "feat: add evidence storage schema"
```

---

### Task 6: Attachment Repository and APIs

**Files:**
- Create: `src/lib/attachments/repository.ts`
- Create: `src/lib/attachments/repository.test.ts`
- Create: `src/app/api/attachments/images/route.ts`
- Create: `src/app/api/attachments/images/[attachmentId]/route.ts`

- [ ] **Step 1: Write failing attachment-to-evidence tests**

Create `src/lib/attachments/repository.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { attachmentToEvidence } from "./repository";

describe("attachmentToEvidence", () => {
  it("converts a ready visual analysis into image evidence", () => {
    expect(attachmentToEvidence({
      id: "a1",
      status: "ready",
      analysis: {
        description: "A chart",
        ocrText: "Revenue 2026",
        objects: ["chart"],
        uncertainties: [],
      },
    })).toMatchObject({
      id: "a1",
      kind: "image",
      title: "图片分析",
    });
  });

  it("rejects unfinished attachments", () => {
    expect(() => attachmentToEvidence({ id: "a1", status: "analyzing", analysis: null })).toThrow();
  });
});
```

- [ ] **Step 2: Run and verify RED**

Run:

```powershell
npm test -- src/lib/attachments/repository.test.ts
```

Expected: FAIL because the repository does not exist.

- [ ] **Step 3: Implement attachment repository helpers**

Implement:

```ts
export function attachmentToEvidence(attachment): EvidenceItem
export async function createImageAttachment(client, input)
export async function markAttachmentReady(client, id, userId, analysis)
export async function markAttachmentFailed(client, id, userId)
export async function loadReadyAttachments(client, userId, sessionId, ids)
export async function deleteAttachment(client, userId, attachmentId)
```

`loadReadyAttachments` must filter by `user_id`, `session_id`, `status = ready`, and requested ids.

- [ ] **Step 4: Implement image upload API**

`POST /api/attachments/images` must:

1. require Supabase authentication;
2. accept `sessionId` and one `image` in multipart form data;
3. call `ensureChatSession` with the client-generated `sessionId`, current user and default Flash model; an existing session must still belong to the current user;
4. enforce per-file and total user storage quota;
5. validate bytes with `validateImageUpload`;
6. upload to private bucket path `${userId}/${sessionId}/${uuid}-${safeName}`;
7. insert attachment with `analyzing`;
8. call Vision;
9. update attachment to `ready`;
10. return `{ attachmentId, status, analysis }`;
11. mark `failed` and remove Storage object if analysis fails.

- [ ] **Step 5: Implement deletion API**

`DELETE /api/attachments/images/[attachmentId]` must:

1. authenticate;
2. load only the current user's attachment;
3. remove the Storage object;
4. remove the database row;
5. return `204`.

- [ ] **Step 6: Run tests, typecheck, and commit**

Run:

```powershell
npm test -- src/lib/attachments/repository.test.ts
npm run typecheck
```

Expected: PASS.

Commit:

```powershell
git add src/lib/attachments src/app/api/attachments
git commit -m "feat: add image attachment APIs"
```

---

### Task 7: Chat Request and Orchestration

**Files:**
- Create: `src/lib/chat/request.ts`
- Create: `src/lib/chat/request.test.ts`
- Create: `src/lib/chat/orchestrator.ts`
- Create: `src/lib/chat/orchestrator.test.ts`
- Modify: `src/app/api/chat/route.ts`
- Modify: `src/lib/chat/repository.ts`
- Modify: `src/lib/usage/repository.ts`

- [ ] **Step 1: Write failing request validation tests**

Create `src/lib/chat/request.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { chatRequestSchema } from "./request";

describe("chatRequestSchema", () => {
  it("accepts product modes and attachment ids", () => {
    const result = chatRequestSchema.parse({
      messages: [{ id: "m1", role: "user", parts: [{ type: "text", text: "hello" }] }],
      sessionId: "00000000-0000-4000-8000-000000000001",
      mode: "thinking",
      attachmentIds: ["00000000-0000-4000-8000-000000000002"],
      useKnowledge: true,
      useWeb: true,
    });
    expect(result.mode).toBe("thinking");
  });

  it("rejects client supplied model names", () => {
    expect(() => chatRequestSchema.parse({
      messages: [],
      sessionId: "00000000-0000-4000-8000-000000000001",
      mode: "fast",
      model: "arbitrary-model",
    })).toThrow();
  });
});
```

- [ ] **Step 2: Run and verify RED**

Run:

```powershell
npm test -- src/lib/chat/request.test.ts
```

Expected: FAIL because the schema does not exist.

- [ ] **Step 3: Implement request schema**

Create `src/lib/chat/request.ts` with a strict Zod schema:

```ts
export const chatRequestSchema = z.object({
  messages: z.array(z.custom<UIMessage>()).min(1).max(100),
  sessionId: z.string().uuid(),
  mode: z.enum(deepSeekModes).default("fast"),
  attachmentIds: z.array(z.string().uuid()).max(4).default([]),
  useKnowledge: z.boolean().default(true),
  useWeb: z.boolean().default(false),
}).strict();
```

- [ ] **Step 4: Write failing orchestration tests**

Create `src/lib/chat/orchestrator.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildChatGenerationConfig } from "./orchestrator";

describe("buildChatGenerationConfig", () => {
  it("omits temperature for thinking mode", () => {
    expect(buildChatGenerationConfig({
      mode: "thinking",
      userId: "u1",
      evidence: [],
    })).not.toHaveProperty("temperature");
  });

  it("adds evidence instructions and fast temperature", () => {
    const result = buildChatGenerationConfig({
      mode: "fast",
      userId: "u1",
      evidence: [{ id: "w1", kind: "web", title: "Source", content: "Fact" }],
    });
    expect(result.temperature).toBe(0.3);
    expect(result.system).toContain("Source");
  });
});
```

- [ ] **Step 5: Run and verify RED**

Run:

```powershell
npm test -- src/lib/chat/orchestrator.test.ts
```

Expected: FAIL because orchestrator does not exist.

- [ ] **Step 6: Implement generation configuration**

`buildChatGenerationConfig` must:

- call `buildDeepSeekModeConfig`;
- create a provider with the mode request body;
- append evidence context to the system prompt;
- require citation markers when evidence exists;
- expose `temperature` only for fast mode;
- return `{ model, system, temperature?, providerRequestBody }`.

- [ ] **Step 7: Refactor the chat route**

The route must:

1. parse `chatRequestSchema`;
2. authenticate and check quota;
3. ensure session using the mapped real model;
4. save the newest UI message including reasoning/tool parts;
5. load attachment evidence by server-side ids;
6. create tools with `webEnabled: useWeb`;
7. preserve reasoning parts through `convertToModelMessages`;
8. use `stopWhen: stepCountIs(5)`;
9. record model usage, cache tokens, reasoning tokens, duration, mode, and tool count;
10. classify surfaced provider errors with `classifyDeepSeekError`.

Remove the old free-form `model` request property.

- [ ] **Step 8: Run tests and commit**

Run:

```powershell
npm test -- src/lib/chat/request.test.ts src/lib/chat/orchestrator.test.ts
npm test
npm run typecheck
```

Expected: PASS.

Commit:

```powershell
git add src/lib/chat src/lib/usage src/app/api/chat/route.ts
git commit -m "feat: orchestrate trusted chat evidence"
```

---

### Task 8: Split the Chat Frontend and Add Multimodal Controls

**Files:**
- Create: `src/components/chat/types.ts`
- Create: `src/components/chat/chat-workspace.tsx`
- Create: `src/components/chat/history-sidebar.tsx`
- Create: `src/components/chat/chat-header.tsx`
- Create: `src/components/chat/message-list.tsx`
- Create: `src/components/chat/composer.tsx`
- Create: `src/components/chat/workspace-panel.tsx`
- Create: `src/components/chat/attachment-queue.ts`
- Create: `src/components/chat/attachment-queue.test.ts`
- Modify: `src/components/chat/chat-shell.tsx`
- Modify: `src/app/globals.css`
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Write failing attachment queue tests**

Create `src/components/chat/attachment-queue.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { appendImageFiles } from "./attachment-queue";

describe("appendImageFiles", () => {
  it("keeps image files and enforces four attachments", () => {
    const files = Array.from({ length: 5 }, (_, index) =>
      new File(["x"], `${index}.png`, { type: "image/png" }),
    );
    const result = appendImageFiles([], files, 4);
    expect(result).toHaveLength(4);
  });

  it("ignores non-image files and duplicate name-size pairs", () => {
    const image = new File(["x"], "a.png", { type: "image/png" });
    const text = new File(["x"], "a.txt", { type: "text/plain" });
    expect(appendImageFiles([image], [image, text], 4)).toEqual([image]);
  });
});
```

- [ ] **Step 2: Run and verify RED**

Run:

```powershell
npm test -- src/components/chat/attachment-queue.test.ts
```

Expected: FAIL because the queue helper does not exist.

- [ ] **Step 3: Implement the queue helper**

Create `attachment-queue.ts` with:

```ts
export function appendImageFiles(current: File[], incoming: File[], limit: number) {
  const seen = new Set(current.map((file) => `${file.name}:${file.size}`));
  const next = [...current];

  for (const file of incoming) {
    const key = `${file.name}:${file.size}`;
    if (!file.type.startsWith("image/") || seen.has(key) || next.length >= limit) continue;
    next.push(file);
    seen.add(key);
  }

  return next;
}
```

- [ ] **Step 4: Define shared UI types**

Create `types.ts` containing:

```ts
export type ChatMode = "fast" | "thinking";

export interface PendingAttachment {
  localId: string;
  file: File;
  previewUrl: string;
  status: "queued" | "uploading" | "ready" | "failed";
  attachmentId?: string;
  error?: string;
}
```

- [ ] **Step 5: Extract presentational components**

Move existing markup without changing behavior into:

- `HistorySidebar`
- `ChatHeader`
- `MessageList`
- `WorkspacePanel`

`chat-shell.tsx` becomes a compatibility export:

```ts
export { ChatWorkspace as ChatShell } from "./chat-workspace";
```

- [ ] **Step 6: Build the mode header**

`ChatHeader` receives:

```ts
interface ChatHeaderProps {
  mode: ChatMode;
  onModeChange(mode: ChatMode): void;
  onOpenHistory(): void;
  onOpenSettings(): void;
}
```

Render a stable two-segment control labeled `快速` and `深度思考`. Use icons and `aria-pressed`.

- [ ] **Step 7: Build reasoning and source rendering**

`MessageList` must:

- render `text` parts with `MessageResponse`;
- render `reasoning` parts inside `<details>` with summary `思考过程`;
- render tool parts with their execution state;
- render `source-url` and source-document parts as a numbered source list;
- use `target="_blank"` and `rel="noreferrer noopener"` for external links.

- [ ] **Step 8: Build image composer interactions**

`Composer` must:

- include an icon-only image picker with tooltip/`aria-label`;
- accept drag/drop and paste events;
- display fixed-size 72x72 previews;
- revoke object URLs when items are removed or the component unmounts;
- upload queued images before calling `onSend`;
- disable send while attachments are uploading;
- return ready attachment ids with the text.

- [ ] **Step 9: Wire the workspace transport**

`ChatWorkspace` owns:

- `mode`;
- `useKnowledge`;
- `useWeb`;
- `sessionId`;
- pending attachment state;
- AI SDK transport.

The request body must be:

```ts
{
  messages,
  sessionId,
  mode,
  attachmentIds,
  useKnowledge,
  useWeb,
}
```

Add a visible web toggle with a globe/search icon. Do not reset messages when mode changes.

- [ ] **Step 10: Update responsive CSS**

Add styles for:

- `.mode-switch`
- `.reasoning-block`
- `.source-list`
- `.attachment-strip`
- `.attachment-preview`
- `.composer-drop-active`

Ensure:

- preview sizes cannot shift the composer;
- long source URLs wrap;
- mobile input controls do not overlap;
- right panel remains hidden below the existing tablet breakpoint.

- [ ] **Step 11: Run tests, lint, and typecheck**

Run:

```powershell
npm test -- src/components/chat/attachment-queue.test.ts
npm run lint
npm run typecheck
```

Expected: PASS with no lint warnings.

- [ ] **Step 12: Commit**

```powershell
git add src/components/chat src/app/globals.css src/app/page.tsx
git commit -m "feat: add multimodal chat workspace"
```

---

### Task 9: Documentation, Full Verification, and Browser Acceptance

**Files:**
- Modify: `README.md`
- Modify: `.env.example`
- Modify: `docs/superpowers/specs/2026-06-18-trusted-enhancement-design.md` only if implementation details changed

- [ ] **Step 1: Update README setup**

Document:

- DeepSeek fast/thinking mode mapping;
- Vision endpoint requirements;
- Tavily setup;
- new migrations;
- private `knowledge` bucket usage for both documents and images;
- image limits;
- privacy and source citation behavior.

- [ ] **Step 2: Run all automated verification**

Run:

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

Expected:

- lint: zero errors and warnings;
- typecheck: pass;
- tests: all pass;
- build: pass and list attachment routes.

- [ ] **Step 3: Start the local server**

Run with a hidden background process:

```powershell
Start-Process -WindowStyle Hidden -FilePath npm.cmd -ArgumentList "run","dev","--","--port","3000" -WorkingDirectory "E:\codex\LxueAI"
```

Expected: app responds at `http://localhost:3000`.

- [ ] **Step 4: Browser acceptance at desktop**

Use the in-app browser at `1440x900` and verify:

- brand, history, conversation and right panel fit without overlap;
- fast/thinking switch remains stable;
- web toggle and image picker are visible;
- image preview/remove/upload interaction works when Vision is configured;
- reasoning details expand/collapse;
- sources are clickable.

- [ ] **Step 5: Browser acceptance at mobile**

Use a `390x844` viewport and verify:

- history opens as a drawer;
- composer controls wrap without clipping;
- image previews remain inside the viewport;
- source URLs wrap;
- messages do not overlap.

- [ ] **Step 6: Check the final diff**

Run:

```powershell
git diff --check
git status --short
```

Expected: no whitespace errors and only intentional changes.

- [ ] **Step 7: Commit documentation and verification adjustments**

```powershell
git add README.md .env.example docs src supabase
git commit -m "docs: document trusted multimodal setup"
```

- [ ] **Step 8: Run final test and build once more**

Run:

```powershell
npm test
npm run build
```

Expected: both pass after the final commit.
