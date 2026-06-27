# 零雪 LxueAI

零雪 LxueAI 是一个 Codex 风格的 AI 对话工作台，当前按“可上线聊天版”收口：支持流式聊天、会话历史、图片附件、知识库 RAG、联网工具、模型/API 后台、账户页和管理员后台。生图、生视频在本阶段只保留导航、能力开关和 provider/capability 扩展接口。

## 核心能力

- Codex 风格工作台：左侧导航、中央对话区、右侧抽屉、移动端侧栏。
- 对话能力：流式回复、工具调用、联网搜索、知识库检索、图片理解入口按模型能力显示。
- 模型/API 后台：用户可添加供应商 API Key，跳转官网获取 Key，自动发现模型，只需选择模型。
- 管理员后台：平台供应商连接、平台模型发现、策略、用户角色、健康状态、审计日志。
- 安全边界：用户 API Key 使用 AES-GCM 加密保存；管理员 API 使用统一 guard；错误响应不泄露内部异常。
- 不包含百度千帆供应商。

## 技术栈

- Next.js 16 App Router、React 19、TypeScript、Tailwind CSS
- Vercel AI SDK、`@ai-sdk/openai-compatible`
- Supabase Auth、Postgres、Storage、pgvector
- OpenAI-compatible LLM / Embedding / Vision / Search provider 接口

## 环境变量

复制 `.env.example` 为 `.env.local`，至少配置：

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SERVICE_ROLE_KEY=

DEEPSEEK_API_KEY=
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_DEFAULT_MODEL=deepseek-v4-flash

MODEL_CREDENTIALS_MASTER_KEY=
MODEL_CREDENTIALS_KEY_VERSION=1
ADMIN_EMAILS=
```

`MODEL_CREDENTIALS_MASTER_KEY` 必须是 32 字节随机值的 base64，用于加密用户和平台供应商 API Key。

可选能力：

```bash
WEB_SEARCH_BASE_URL=https://api.tavily.com
WEB_SEARCH_API_KEY=
WEB_SEARCH_PROVIDER=tavily
WEB_SEARCH_MAX_RESULTS=6

VISION_BASE_URL=
VISION_API_KEY=
VISION_MODEL=
VISION_MAX_IMAGES=4
VISION_MAX_FILE_BYTES=8388608

IMAGE_GENERATION_ENABLED=false
VIDEO_GENERATION_ENABLED=false
```

## Supabase 迁移

按顺序执行：

```text
supabase/migrations/20260617000000_lxueai_mvp.sql
supabase/migrations/20260618062331_trusted_enhancement.sql
supabase/migrations/20260619000000_model_provider_admin.sql
```

创建名为 `knowledge` 的私有 Storage bucket，用于知识库文件和聊天图片。服务端不会返回永久公开 URL。

## 页面

- `/`：Codex 风格对话工作台
- `/knowledge`：知识库上传、按文档 ID 重建索引、额度状态
- `/settings/models`：用户模型/API 设置
- `/account`：账户与用量状态
- `/admin`：管理员后台

## API

- `POST /api/chat`
- `GET /api/chat/sessions/[sessionId]`
- `POST /api/chat/sessions/[sessionId]/model`
- `POST /api/attachments/images`
- `DELETE /api/attachments/images/[attachmentId]`
- `POST /api/knowledge/upload`
- `POST /api/knowledge/reindex`
- `GET /api/usage/today`
- `GET /api/model-settings`
- `GET/POST /api/model-settings/providers`
- `POST /api/model-settings/providers/[id]/discover`
- `GET /api/admin/overview`
- `GET/POST /api/admin/providers`
- `POST /api/admin/providers/[id]/discover`
- `PATCH /api/admin/policies`
- `POST /api/admin/users/roles`
- `GET /api/admin/audit`

## 本地开发

```bash
npm install
npm run dev
```

验证命令：

```bash
npm test
npm run typecheck
npm run lint
npm run build
```
