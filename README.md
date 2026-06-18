# 零雪AI

零雪AI 是一个可信 DeepSeek 对话工作台，包含流式对话、快速/深度思考模式、邮箱 Magic Link 登录、会话历史、个人知识库 RAG、带来源的联网搜索、图片理解、安全内嵌工具和基础用量限制。

## 技术栈

- Next.js 16 App Router、React 19、TypeScript、Tailwind CSS
- Vercel AI SDK、`@ai-sdk/openai-compatible`
- Supabase Auth、Postgres、Storage、pgvector
- DeepSeek API
- Tavily Search API
- OpenAI-compatible Embedding 与 Vision API

## 模型模式

- `快速`：`deepseek-v4-flash`，关闭 thinking，固定 `temperature: 0.3`
- `深度思考`：`deepseek-v4-pro`，开启 thinking 与高 reasoning effort，不发送采样参数

客户端只提交产品模式，真实模型和固定参数由服务端映射，用户不能覆盖模型名称。

## 环境变量

复制 `.env.example` 为 `.env.local`，填写 Supabase、DeepSeek 和 Embedding 配置。

联网搜索需要：

```bash
WEB_SEARCH_BASE_URL=https://api.tavily.com
WEB_SEARCH_API_KEY=
WEB_SEARCH_PROVIDER=tavily
WEB_SEARCH_MAX_RESULTS=6
```

图片理解需要一个支持 OpenAI Chat Completions 图片输入的接口：

```bash
VISION_BASE_URL=
VISION_API_KEY=
VISION_MODEL=
VISION_MAX_IMAGES=4
VISION_MAX_FILE_BYTES=8388608
```

未配置 Vision 时，前端会隐藏图片入口；未启用联网时，普通问答不会自动搜索。

## Supabase

按顺序执行：

```text
supabase/migrations/20260617000000_lxueai_mvp.sql
supabase/migrations/20260618062331_trusted_enhancement.sql
```

第二份迁移增加 `message_attachments` 与 `web_search_events`。所有用户数据表启用 RLS，附件和搜索记录只能由所属用户读取。

创建名为 `knowledge` 的私有 Storage bucket，用于保存知识库原文和聊天图片。服务端不会返回永久公开 URL。

## 上传限制

- 知识库：PDF、DOCX、Markdown、TXT
- 聊天图片：JPEG、PNG、WebP、GIF 静态首帧
- 每条消息最多 4 张图片
- 单张图片默认最多 8 MB
- 服务端校验 MIME、文件签名、大小、用户身份和会话归属

## 本地开发

```bash
npm install
npm run dev
```

验证命令：

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## API

- `POST /api/chat`
- `GET /api/chat/sessions/[sessionId]`
- `POST /api/attachments/images`
- `DELETE /api/attachments/images/[attachmentId]`
- `POST /api/knowledge/upload`
- `POST /api/knowledge/reindex`
- `GET /api/usage/today`

## 可信回答

- DeepSeek 负责最终推理和回答
- 图片、知识库与联网结果统一转换为证据上下文
- 联网结果使用编号来源展示，外部链接可追溯
- 搜索或图片分析失败时会明确降级，不把未核验内容伪装成事实
- 平台只使用服务端 Provider 密钥，不接受用户自带密钥
