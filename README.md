# 零雪AI

零雪AI 是一个 Next.js 对话工作台 MVP：DeepSeek 流式对话、邮箱 Magic Link 登录、会话历史、个人知识库 RAG、安全内嵌 MCP 风格工具、基础用量限制，以及冷白雪感的品牌界面。

## Stack

- Next.js App Router + TypeScript + Tailwind CSS
- Vercel AI SDK + `@ai-sdk/openai-compatible`
- Supabase Auth, Postgres, Storage, pgvector
- DeepSeek API compatible endpoint
- OpenAI-compatible embedding endpoint,默认按 BGE-M3 1024 维规划

## Environment

Copy `.env.example` to `.env.local` and fill:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SERVICE_ROLE_KEY=

DEEPSEEK_API_KEY=
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_DEFAULT_MODEL=deepseek-v4-flash

EMBEDDING_BASE_URL=
EMBEDDING_API_KEY=
EMBEDDING_MODEL=bge-m3
EMBEDDING_DIMENSIONS=1024

ADMIN_EMAILS=
```

## Supabase

Apply the migration in `supabase/migrations/20260617000000_lxueai_mvp.sql`.

The migration creates:

- `profiles`
- `chat_sessions`
- `chat_messages`
- `knowledge_documents`
- `knowledge_chunks` with `vector(1024)`
- `tool_invocations`
- `usage_events`
- `user_quotas`
- `mcp_servers`

All user-owned tables have RLS enabled. Remote MCP endpoints are intentionally admin-managed in this MVP; users cannot add arbitrary remote MCP servers.

Create a private Supabase Storage bucket named `knowledge` for original uploads. The app still indexes extracted text if the bucket is absent, but `storage_path` will stay `null`.

## Local Development

```bash
npm install
npm run dev
```

Verification:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## API Routes

- `POST /api/chat`
- `GET /api/chat/sessions/[sessionId]`
- `POST /api/knowledge/upload`
- `POST /api/knowledge/reindex`
- `GET /api/usage/today`

## Notes

- The platform uses one server-side DeepSeek key. User supplied provider keys are not accepted.
- Uploads support PDF, DOCX, MD, and TXT.
- Embedded tools include knowledge search, safe arithmetic, current time, and document excerpt retrieval.
