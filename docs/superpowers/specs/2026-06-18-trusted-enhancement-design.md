# 零雪AI可信增强层设计

日期：2026-06-18  
状态：待实施

## 目标

在保持 DeepSeek 为主要推理模型的前提下，为零雪AI补充可靠性、图片理解和实时联网检索能力。

本阶段解决四个问题：

1. 当前代码虽然使用了正确模型标识，但还没有把模型、思考开关和产品模式绑定成可靠配置。
2. DeepSeek 的思考模式、工具调用上下文和采样参数没有被正确处理。
3. DeepSeek 当前聊天接口不原生接收图片，需要独立视觉前处理。
4. DeepSeek 的内部知识可能过时，需要有来源的实时检索来核验时效性事实。

本阶段不实现语音、代码沙盒、公开远程 MCP 市场、支付和 Redis 断线续传。

## 设计原则

- DeepSeek 负责最终推理和回答，不承担它当前不支持的视觉输入。
- 图片、搜索结果和知识库内容都作为可追踪证据进入上下文。
- 回答可以降级，但不能把未完成的检索或识别伪装成已验证事实。
- 工具只能访问当前用户数据，并设置调用次数、超时和结果大小上限。
- 新能力使用独立模块和窄接口，避免继续扩大现有 `chat-shell.tsx`。

## DeepSeek 接入修正

### 模型和模式

只向 UI 暴露两个产品模式：

- `fast`：使用 `deepseek-v4-flash` 并关闭思考模式，适合简单问答和低延迟场景。
- `thinking`：使用 `deepseek-v4-pro` 并启用思考模式，适合复杂推理和工具调用。

UI 只展示产品模式，服务端负责将其映射到真实模型和固定参数，客户端不能任意提交模型名称。

服务端通过 provider 的 `transformRequestBody` 写入 DeepSeek 特有参数：

```json
{
  "model": "deepseek-v4-pro",
  "thinking": { "type": "enabled" },
  "reasoning_effort": "high",
  "user_id": "<stable-user-id>"
}
```

`fast` 模式固定写入：

```json
{
  "model": "deepseek-v4-flash",
  "thinking": { "type": "disabled" },
  "user_id": "<stable-user-id>"
}
```

### 参数规则

- `thinking` 模式不发送 `temperature`、`top_p` 等官方明确忽略的采样参数。
- `fast` 模式使用 `temperature: 0.3`；用户不能自行覆盖采样参数。
- 使用 AI SDK 的 reasoning parts 保存思考内容，确保工具调用的后续模型请求能回传 `reasoning_content`。
- UI 默认折叠思考内容，用户可以展开查看。

### 可靠性

新增统一的 DeepSeek 错误分类：

- `auth_error`
- `quota_error`
- `rate_limited`
- `provider_timeout`
- `empty_response`
- `invalid_tool_call`
- `provider_unavailable`

只对网络错误、超时、429 和 5xx 做有限重试。认证、额度和输入错误不重试。

每次生成记录：

- 产品模式和真实模型
- 输入、输出、思考 token
- 缓存命中 token
- 总耗时
- 工具调用次数
- 最终状态与错误分类

## 图片多模态

### 用户流程

输入区支持：

- 文件选择
- 拖拽图片
- 剪贴板粘贴

发送前展示缩略图，可单独删除。每条消息最多 4 张图片，单张默认不超过 8 MB，允许 JPEG、PNG、WebP 和 GIF 静态首帧。

### 服务端流程

1. 客户端将图片上传到私有 Supabase Storage。
2. 服务端验证 MIME、扩展名、魔数、文件大小和用户额度。
3. 图片交给可配置的 OpenAI-compatible Vision endpoint。
4. Vision 服务返回结构化结果：
   - 简短描述
   - OCR 文本
   - 关键对象和区域
   - 不确定项
5. 服务端把视觉结果转换为文本证据，连同用户问题发送给 DeepSeek。
6. 原图路径、视觉结果和最终消息通过 attachment id 关联。

Vision 环境变量：

```bash
VISION_BASE_URL=
VISION_API_KEY=
VISION_MODEL=
VISION_MAX_IMAGES=4
VISION_MAX_FILE_BYTES=8388608
```

如果 Vision 未配置，UI 隐藏图片按钮。视觉处理失败时，不发送该图片的臆测描述，并返回明确错误。

### 数据表

新增 `message_attachments`：

| 字段 | 用途 |
| --- | --- |
| `id` | 附件标识 |
| `user_id` | 数据所有者 |
| `session_id` | 所属会话 |
| `message_id` | 所属消息，可在消息保存后补写 |
| `kind` | `image` |
| `mime_type` | 文件类型 |
| `byte_size` | 文件大小 |
| `storage_path` | 私有存储路径 |
| `width` / `height` | 图片尺寸 |
| `analysis` | Vision 结构化输出 |
| `status` | `uploaded`、`analyzing`、`ready`、`failed` |
| `created_at` | 创建时间 |

表启用 RLS，只允许所有者读取。写入通过服务端验证后的 API 完成。

## 联网搜索

### 工具接口

增加 `searchWeb` 内嵌工具：

```ts
interface SearchWebInput {
  query: string;
  recencyDays?: number;
  maxResults?: number;
}
```

输出统一为：

```ts
interface WebSource {
  id: string;
  title: string;
  url: string;
  snippet: string;
  publishedAt?: string;
  fetchedAt: string;
  score: number;
}
```

搜索 Provider 使用适配器接口。第一版实现 Tavily Search API，不把第三方响应格式泄漏到聊天层。适配器边界保留，后续可以增加自托管 SearXNG。

环境变量：

```bash
WEB_SEARCH_BASE_URL=https://api.tavily.com
WEB_SEARCH_API_KEY=
WEB_SEARCH_PROVIDER=tavily
WEB_SEARCH_MAX_RESULTS=6
```

### 搜索策略

- 用户明确要求“最新、今天、价格、新闻、法规、版本”等信息时，系统提示要求优先调用搜索。
- 普通常识问题不自动搜索，降低延迟与成本。
- 结果进行 URL 规范化、域名去重和文本长度限制。
- 第一版使用轻量词项相关度重排；后续可替换为专用 reranker。
- 最终回答使用 `[1]`、`[2]` 形式引用，并在消息底部显示来源列表。
- 搜索失败时，回答必须说明“实时检索未完成”，不能给出已核验措辞。

### 数据表

新增 `web_search_events`：

- `id`
- `user_id`
- `session_id`
- `query`
- `provider`
- `results`
- `duration_ms`
- `status`
- `error_code`
- `created_at`

该表用于成本、质量和失败分析，不保存网页全文。

## 证据上下文

知识库、图片和联网搜索统一转换为 `EvidenceItem`：

```ts
interface EvidenceItem {
  id: string;
  kind: "knowledge" | "image" | "web";
  title: string;
  content: string;
  sourceUrl?: string;
  metadata?: Record<string, unknown>;
}
```

聊天服务只消费 `EvidenceItem[]`，不直接依赖各 Provider 返回格式。最终答案引用映射回该结构。

上下文预算按以下顺序裁剪：

1. 当前用户问题
2. 当前图片证据
3. 高相关知识库内容
4. 高相关实时搜索结果
5. 最近会话消息
6. 较早历史

任何单一工具不能占满全部上下文。

## 前端结构

拆分当前 `chat-shell.tsx`：

- `chat-workspace.tsx`：会话和传输状态编排
- `history-sidebar.tsx`：会话历史
- `chat-header.tsx`：快速/思考切换
- `message-list.tsx`：文本、reasoning、工具和来源渲染
- `composer.tsx`：输入、图片预览、拖拽和粘贴
- `workspace-panel.tsx`：知识库、工具和设置

新增 UI：

- 快速/深度思考分段控件
- 可折叠思考过程
- 图片缩略图队列
- 来源列表和可点击链接
- 视觉识别、搜索和工具执行状态
- 失败后的重试按钮

移动端保留单列聊天，历史和工作区面板使用抽屉。

## API

新增：

- `POST /api/attachments/images`：验证、上传和视觉分析图片。
- `DELETE /api/attachments/images/[attachmentId]`：删除未发送或用户主动移除的图片。

扩展 `POST /api/chat`：

```ts
interface ChatRequest {
  messages: UIMessage[];
  sessionId: string;
  mode: "fast" | "thinking";
  attachmentIds?: string[];
  useKnowledge: boolean;
  useWeb: boolean;
}
```

聊天接口在调用模型前加载附件和证据，客户端不能直接提交伪造的视觉分析结果。

## 安全与成本

- 所有附件和工具查询均验证当前 Supabase 用户。
- 私有 Storage 不返回永久公开 URL。
- 附件分析、搜索和模型调用都计入 `usage_events`。
- 图片和搜索结果限制数量与大小。
- 搜索 URL 只允许 `http` / `https`，拒绝本地地址和保留网段，防止 SSRF。
- 工具循环最多 5 步；单个工具设置独立超时。
- Provider 错误返回用户可理解的信息，服务端日志保留详细原因。

## 测试

### 单元测试

- DeepSeek 模式到请求体参数的映射。
- 思考模式不发送无效采样参数。
- Vision 响应解析和空响应处理。
- 图片 MIME、魔数、大小和数量验证。
- 搜索结果规范化、去重和重排。
- URL 安全校验。
- Evidence 上下文预算和裁剪。
- Provider 错误分类与重试判断。

### 集成测试

- 用户不能读取其他用户附件。
- 图片上传后生成 analysis 并能绑定消息。
- 搜索工具保存事件并返回规范化来源。
- thinking + tool call 的后续请求保留 reasoning。
- 未配置 Vision 或 Search 时功能正确降级。

### 浏览器验收

- 桌面和移动端无重叠。
- 拖拽、粘贴和选择图片均能预览和删除。
- 快速/思考切换不会重置会话。
- reasoning 可以展开和折叠。
- 来源链接可见、可点击且与回答编号对应。
- Provider 失败时显示可恢复状态。

## 实施顺序

1. 修正 DeepSeek 模型和模式请求。
2. 提取 Evidence 与错误分类模块。
3. 实现搜索适配器和工具。
4. 实现图片上传、视觉分析和附件数据层。
5. 拆分聊天前端并接入新交互。
6. 完成迁移、集成测试、生产构建和浏览器验收。

## 依据

- [DeepSeek API Docs](https://api-docs.deepseek.com/)
- [DeepSeek Thinking Mode](https://api-docs.deepseek.com/guides/thinking_mode)
- [DeepSeek JSON Output](https://api-docs.deepseek.com/guides/json_mode)
- [DeepSeek Rate Limit and User Isolation](https://api-docs.deepseek.com/quick_start/rate_limit)
- [LibreChat](https://github.com/danny-avila/LibreChat)
- [LobeHub](https://github.com/lobehub/lobehub)
