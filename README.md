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
- Supabase Auth（手机号验证码）、Postgres、Storage、pgvector
- OpenAI-compatible LLM / Embedding / Vision / Search provider 接口

## 环境变量

复制 `.env.example` 为 `.env.local`。本地只看 UI 和链路时可以先不配置 Supabase；需要真实模型回复时至少配置 `DEEPSEEK_API_KEY`；需要手机号登录、会话保存、知识库和用户 API Key 持久化时再配置 Supabase。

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

## 本地测试模式

没有 Supabase 环境变量时，应用会进入本地测试模式：

- `/` 可以直接打开对话工作台。
- `POST /api/chat` 会兼容前端流式对话；如果没有 `DEEPSEEK_API_KEY`，会返回 API 配置指引；如果配置了 Key，会调用 DeepSeek/OpenAI-compatible 接口。
- 本地模式不保存云端会话、知识库文件、用户 API Key。
- `/settings/models` 会显示供应商入口和 `.env.local` 配置方式。

## Supabase 迁移

按顺序执行：

```text
supabase/migrations/20260617000000_lxueai_mvp.sql
supabase/migrations/20260618062331_trusted_enhancement.sql
supabase/migrations/20260619000000_model_provider_admin.sql
supabase/migrations/20260627000000_phone_login_profiles.sql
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

## DeepSeek-V4-Pro 权重接入

`E:/Github开源项目/DeepSeek-V4-Pro/` 是完整模型权重目录，不能直接上传到 Vercel/Next.js 应用里运行。正确方式是：

1. 在有 GPU 的服务器或本机 GPU 环境启动 vLLM、SGLang、LMDeploy 等推理服务。
2. 把服务暴露成 OpenAI-compatible `/v1/chat/completions` 与 `/v1/models` 接口。
3. 在 LxueAI 的 `.env.local` 中填写 `DEEPSEEK_BASE_URL=http://你的推理服务/v1` 和对应 `DEEPSEEK_API_KEY`。
4. 进入 `/settings/models` 验证模型入口。

## 部署到哪里运行测试

推荐组合：

- 前端/Next.js：Vercel、Netlify 或自己的 Node 服务器。Vercel 最省事。
- 数据库、手机号登录、Storage、pgvector：Supabase 项目。
- 大模型 API：DeepSeek 官方 API、其他 OpenAI-compatible API，或你自己的 GPU 推理服务。
- DeepSeek-V4-Pro 权重：GPU 推理服务器，不要放到 Vercel。

上线测试最小步骤：

1. 创建 Supabase 项目并执行 migrations。
2. 在 Supabase Auth 开启 Phone/SMS 登录提供商。
3. 创建私有 Storage bucket：`knowledge`。
4. 把本仓库部署到 Vercel。
5. 在 Vercel 环境变量里填写 `.env.example` 中的 Supabase、模型和加密 Key。
6. 打开 `/settings/models` 添加供应商 API Key，自动发现模型后回到 `/` 对话。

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


