# LxueAI 多模型配置与管理后台设计

日期：2026-06-19  
状态：已确认，待实施计划

## 目标

本阶段把 LxueAI 从固定 DeepSeek 配置升级为可管理的多模型平台，并完成品牌资源替换。

用户可以添加自己的 API Key，系统自动验证密钥、发现可用模型并判断能力，用户只需选择模型，不需要手动输入模型名称。管理员可以在独立后台管理平台公共密钥、默认模型、备用模型、服务开关、用户 API 策略和管理员角色。

首批支持：

- 大模型：DeepSeek、Kimi、智谱、MiniMax、腾讯混元、阿里千问、小米 MiMo。
- 搜索：Tavily、博查。
- 自定义服务：OpenAI-compatible HTTPS API。
- 能力：聊天、深度推理、视觉理解、工具调用、Embedding、联网搜索。

百度千帆不在本阶段范围内。

## 已确认的产品规则

- 用户密钥与平台密钥同时存在时，优先使用用户密钥。
- 用户密钥不可用且允许回退时，使用平台公共密钥和平台默认路由。
- 使用用户密钥的模型调用不扣除平台每日消息额度，但仍受防滥用限流约束。
- 支持全局默认模型，也支持单个会话覆盖模型。
- API Key 保存后不可再次读取明文，只能更新、停用或删除。
- 自动模型发现失败时使用维护的官方目录，不提供手动模型名称输入框。
- 平台管理员由 `ADMIN_EMAILS` 初始化，后续通过 `profiles.role = 'admin'` 管理。
- 首版用户界面保持简单；能力路由和备用模型结构在数据层完整保留。

## 非目标

本阶段不实现：

- 模型计费代售、余额充值或订阅。
- 多级组织、团队空间或企业租户。
- 用户自行编排复杂的多模型路由规则。
- 自动跨厂商成本优化。
- 提示词、模型回复正文或 API Key 明文审计。
- 百度千帆接入。

## 方案选择

### 方案 A：继续扩展固定 DeepSeek 分支

每增加一个厂商就在聊天接口中增加条件分支。实现初期较快，但模型发现、视觉、Embedding、搜索和错误处理会很快纠缠在一起，不适合长期维护。

### 方案 B：统一模型网关与厂商适配器

聊天层只依赖统一能力接口，每个厂商通过独立适配器实现认证、模型发现、请求转换、错误归一化和能力判断。用户密钥、平台密钥和故障回退由统一路由器处理。

这是采用的方案。

### 方案 C：完全依赖第三方模型网关

可以减少部分适配工作，但平台密钥、用户自带密钥、国内厂商、数据控制和自定义接口能力受第三方限制，也会引入额外依赖和成本。本阶段不采用。

## 总体架构

系统分为六个边界明确的模块：

1. **聊天前台**
   - 展示用户可用模型。
   - 保存会话级模型覆盖。
   - 不接触 API Key，也不直接理解厂商协议。

2. **用户模型设置**
   - 管理用户自己的厂商连接。
   - 完成密钥验证、模型发现和默认能力选择。
   - 显示密钥来源为“用户密钥”或“平台提供”。

3. **管理员后台**
   - 管理平台公共连接、默认路由、备用路由和服务状态。
   - 管理用户 API 策略、管理员角色和安全审计。

4. **统一模型网关**
   - 接收标准化聊天、视觉、Embedding 或搜索请求。
   - 解析用户偏好、会话覆盖和可用凭据。
   - 选择厂商适配器并执行有限回退。

5. **厂商适配器**
   - 实现厂商端点、认证方式、模型发现和请求转换。
   - 将第三方错误转换为统一错误类型。
   - 输出标准化模型与能力信息。

6. **凭据与审计服务**
   - 只在服务端加密、解密和使用 API Key。
   - 记录不含密钥和对话正文的操作与调用元数据。

## 核心接口

### 厂商适配器

```ts
type ProviderCapability =
  | "chat"
  | "reasoning"
  | "vision"
  | "tools"
  | "embedding"
  | "web_search";

interface DiscoveredModel {
  providerId: string;
  modelId: string;
  displayName: string;
  capabilities: ProviderCapability[];
  contextWindow?: number;
  source: "provider_api" | "official_catalog";
  availability: "available" | "unverified" | "unavailable";
}

interface ProviderAdapter {
  id: string;
  validateCredential(input: ProviderCredentialInput): Promise<void>;
  discoverModels(input: ProviderCredentialInput): Promise<DiscoveredModel[]>;
  createLanguageModel(input: ResolvedModelInput): LanguageModel;
  createEmbeddingModel?(input: ResolvedModelInput): EmbeddingModel;
  search?(input: SearchRequest): Promise<SearchResult[]>;
  classifyError(error: unknown): ProviderError;
}
```

适配器不能直接读取数据库。路由服务负责提供已经授权并解密的凭据，适配器只完成厂商通信。

### 路由解析

每次调用按以下顺序解析：

1. 当前会话显式选择的模型。
2. 用户为对应能力设置的全局默认模型。
3. 管理员为对应能力设置的平台默认模型。
4. 管理员配置的同能力备用模型。

凭据按以下顺序选择：

1. 用户本人对目标厂商启用的有效凭据。
2. 该厂商启用的平台公共凭据。
3. 若目标厂商不可用且允许回退，进入下一条备用模型路由。

任何情况下都不能使用其他用户的凭据。

## 模型发现

### 标准流程

1. 用户选择厂商。
2. 页面显示该厂商的官方 API 申请入口。
3. 用户输入 API Key；自定义服务同时输入 Base URL。
4. 服务端验证输入格式和目标 URL。
5. 适配器使用厂商模型列表接口发现模型。
6. 如果厂商没有可用的模型列表接口，则读取内置官方目录。
7. 对目录候选执行低成本、无生成内容的可用性验证；无法安全验证的模型标记为“未验证”。
8. 规范化模型 ID、显示名称和能力。
9. 页面展示发现结果，用户勾选后保存。

页面不提供手动填写模型名称的入口。

### 目录维护

官方目录保存在代码中的版本化配置内，包含：

- 厂商与官方入口。
- 默认 Base URL。
- 模型 ID 与显示名称。
- 已知能力。
- 模型状态和目录更新时间。

模型目录可由管理员手动刷新，后续可通过定时任务同步。动态发现结果保存快照，但不会自动覆盖管理员明确停用的模型。

### 能力判断

能力信息按以下优先级合并：

1. 厂商模型列表返回的明确元数据。
2. 官方目录中的已知能力。
3. 受控能力探测结果。

系统不会仅根据模型名称猜测能力。无法确认的能力不向用户开放。

## 初始厂商

### 大模型厂商

- DeepSeek
- Kimi
- 智谱
- MiniMax
- 腾讯混元
- 阿里千问
- 小米 MiMo
- 自定义 OpenAI-compatible

### 搜索厂商

- Tavily
- 博查

搜索适配器与大模型适配器分离。模型不能因为支持工具调用就自动获得联网能力，联网搜索必须由已配置的搜索服务执行。

## 数据设计

以下为逻辑表名；最终迁移可以根据现有命名规范微调，但职责不能混合。

### `ai_providers`

保存厂商目录：

- `id`
- `slug`
- `display_name`
- `kind`：`llm`、`search` 或 `custom`
- `official_url`
- `api_key_url`
- `default_base_url`
- `enabled`
- `supports_dynamic_discovery`
- `created_at`
- `updated_at`

### `ai_provider_models`

保存模型目录和发现快照：

- `id`
- `provider_id`
- `model_id`
- `display_name`
- `capabilities`
- `context_window`
- `source`
- `availability`
- `admin_enabled`
- `catalog_version`
- `last_discovered_at`
- `metadata`

同一厂商和模型 ID 唯一。

### `platform_provider_credentials`

保存平台公共凭据：

- `id`
- `provider_id`
- `encrypted_secret`
- `encryption_nonce`
- `encryption_tag`
- `encryption_version`
- `secret_fingerprint`
- `secret_last4`
- `base_url`
- `enabled`
- `allow_fallback`
- `last_validated_at`
- `last_validation_status`
- `created_by`
- `created_at`
- `updated_at`

只能由服务端管理员接口访问。

### `user_provider_credentials`

保存用户私人凭据：

- `id`
- `user_id`
- `provider_id`
- `encrypted_secret`
- `encryption_nonce`
- `encryption_tag`
- `encryption_version`
- `secret_fingerprint`
- `secret_last4`
- `base_url`
- `enabled`
- `allow_platform_fallback`
- `last_validated_at`
- `last_validation_status`
- `created_at`
- `updated_at`

凭据表不向 `authenticated` 角色授予直接读写权限。用户只能通过服务端 API 管理自己的连接，数据库查询结果和 API 响应都不能向浏览器返回 `encrypted_secret`、nonce 或认证标签。

### `credential_models`

记录某条凭据发现并由用户或管理员启用的模型：

- `user_credential_id`，可空
- `platform_credential_id`，可空
- `provider_model_id`
- `enabled`
- `discovery_status`
- `last_checked_at`

数据库约束要求 `user_credential_id` 和 `platform_credential_id` 恰好有一个非空，从而保留真实外键和级联删除能力。

### `model_preferences`

保存全局能力默认值：

- `id`
- `scope`：`user` 或 `platform`
- `user_id`：用户偏好时必填，平台偏好时为空
- `capability`
- `provider_model_id`
- `credential_scope`
- `fallback_order`
- `enabled`

数据库约束保证 `scope = 'user'` 时 `user_id` 非空、`scope = 'platform'` 时 `user_id` 为空。平台可以为同一能力设置一条默认模型和有序备用模型；用户首版只设置一条默认模型。

### 会话模型

现有 `chat_sessions.model` 升级为稳定的 `provider_model_id` 引用，并增加必要的凭据来源提示。会话只保存选择，不保存凭据 ID 或密钥。

### `provider_usage_events`

保存调用元数据：

- `user_id`
- `session_id`
- `provider_id`
- `provider_model_id`
- `capability`
- `credential_source`：`user` 或 `platform`
- `status`
- `error_code`
- `duration_ms`
- `input_tokens`
- `output_tokens`
- `created_at`

不保存 API Key、系统提示词、用户消息或模型回复正文。

### `admin_audit_events`

保存管理员操作：

- `admin_user_id`
- `action`
- `target_type`
- `target_id`
- `safe_metadata`
- `created_at`

`safe_metadata` 只能包含厂商、模型、状态和配置版本等非敏感信息。

## 密钥安全

- 使用服务端环境变量中的主密钥进行认证加密，推荐 AES-256-GCM。
- 每条凭据使用独立随机 nonce，并保存加密版本，支持未来轮换主密钥。
- 数据库只保存密文、nonce、认证标签、指纹和末尾四位。
- API Key 只在服务端短暂解密并传给目标厂商，不写入日志、异常、分析事件或响应。
- 保存接口成功后只返回掩码、状态和最后验证时间。
- 管理员也不能读取用户或平台密钥明文。
- 删除凭据后立即停止路由使用，并隐藏关联模型。
- 服务端日志必须对常见密钥格式和 Authorization 请求头做二次脱敏。

## 自定义 OpenAI-compatible 安全

自定义 Base URL 必须：

- 使用 HTTPS。
- 不允许用户名密码 URL。
- 不允许 localhost、环回、链路本地、私有网段、组播和保留地址。
- DNS 解析后的所有地址都必须通过安全检查，并防止 DNS 重绑定。
- 重定向后的每个目标都重新校验，限制重定向次数。
- 仅允许访问模型发现和模型调用所需路径。
- 设置连接、响应和总时长上限。
- 限制响应体大小。

用户自定义连接只能供该用户本人使用，不能加入平台公共路由。

## 权限设计

### 普通用户

- 读取启用的公共厂商和公共模型目录。
- 管理自己的凭据、发现模型和偏好。
- 读取平台提供模型的可用状态，但不能查看平台凭据。
- 不能访问 `/admin` 或管理员 API。

### 管理员

- 管理平台公共凭据、模型目录、默认路由和备用路由。
- 启用或停用允许用户添加的厂商。
- 管理 `profiles.role`。
- 查看安全审计和不含正文的调用统计。
- 不能查看任何 API Key 明文。

### 管理员初始化

`ADMIN_EMAILS` 只用于引导首批管理员。服务端授权时同时检查：

1. 当前认证用户。
2. `profiles.role = 'admin'`。
3. 初始化阶段允许 `ADMIN_EMAILS` 中的已认证邮箱补写管理员角色。

不能仅依赖前端隐藏入口。

## 用户界面

### 品牌资源

- 用 `E:\图片\零雪LxueAI\LxueAI_透明背景1.png` 替换现有自生成 Logo。
- 用 `E:\图片\雪花浅蓝.png` 替换现有自生成雪花背景。
- 复制到项目 `public` 目录后使用稳定文件名，不在运行时引用用户电脑绝对路径。
- 更新站点图标、侧栏、登录页、聊天空状态和相关品牌引用。

### 用户模型设置页

独立页面包含：

- 聊天、视觉、Embedding 和联网搜索默认值。
- 已连接服务卡片。
- 密钥来源与连接状态。
- 刷新模型列表。
- 更新、停用和删除连接。
- “添加服务”三步弹窗：
  1. 选择厂商。
  2. 输入并验证 API Key。
  3. 从自动发现列表选择模型。

弹窗使用相对整个浏览器视口的固定遮罩居中，不相对侧栏或内容区偏移。

### 聊天页

- 模型选择器显示当前模型和能力标签。
- 新会话继承用户全局默认聊天模型。
- 当前会话可临时切换模型。
- 模型选择不会影响其他会话。
- 模型项标注“用户密钥”或“平台提供”。
- 视觉、知识库和联网功能只展示可用能力。

### 管理员后台

独立 `/admin` 区域包含：

- 服务与模型。
- 能力默认值和备用路由。
- 用户 API 策略。
- 用户与角色。
- 用量与健康状态。
- 安全审计。

首版不向管理员提供复杂流程编排，只提供有序默认和备用模型。

## API 设计

### 用户接口

- `GET /api/model-settings`
- `POST /api/provider-connections/validate`
- `POST /api/provider-connections`
- `PATCH /api/provider-connections/[connectionId]`
- `DELETE /api/provider-connections/[connectionId]`
- `POST /api/provider-connections/[connectionId]/discover`
- `PUT /api/model-preferences`
- `PUT /api/chat/sessions/[sessionId]/model`

验证接口和创建接口都会通过 HTTPS 接收用户当前输入的 API Key。验证接口只在该次请求内使用密钥并返回发现结果，不写数据库、不返回密钥，也不签发可还原密钥的令牌。用户确认模型后，页面从仅存在于组件内存的输入状态再次提交 API Key；创建接口完成第二次格式校验后立即加密保存。页面不得把 API Key 写入 Local Storage、Session Storage、URL、日志或持久化表单缓存。

### 管理员接口

- `GET /api/admin/providers`
- `POST /api/admin/provider-connections`
- `PATCH /api/admin/provider-connections/[connectionId]`
- `DELETE /api/admin/provider-connections/[connectionId]`
- `POST /api/admin/provider-connections/[connectionId]/discover`
- `PUT /api/admin/model-routes`
- `PATCH /api/admin/providers/[providerId]`
- `PATCH /api/admin/users/[userId]/role`
- `GET /api/admin/provider-health`
- `GET /api/admin/audit-events`

每个管理员接口都在服务端执行角色检查。

### 聊天接口

现有 `POST /api/chat` 不再接受任意模型名。客户端只提交：

```ts
interface ChatRequest {
  messages: UIMessage[];
  sessionId: string;
  providerModelId?: string;
  attachmentIds?: string[];
  useKnowledge: boolean;
  useWeb: boolean;
}
```

服务端验证 `providerModelId` 是否属于该用户可用模型集合，然后解析凭据与回退路由。

## 配额与限流

- 平台凭据调用沿用每日消息额度。
- 用户凭据调用不增加每日平台消息计数。
- 两类调用都执行按用户、IP 和接口维度的速率限制。
- 模型发现和密钥验证使用比聊天更严格的频率限制。
- 回退到平台凭据后，该次调用按平台额度计费，并在发起前检查剩余额度。
- 自动重试不会重复扣除平台消息次数；仅最终发起的一次业务调用计数。

## 错误与回退

统一错误类型：

- `invalid_credential`
- `insufficient_permission`
- `quota_exhausted`
- `rate_limited`
- `provider_timeout`
- `provider_unavailable`
- `model_unavailable`
- `invalid_endpoint`
- `unsafe_endpoint`
- `discovery_failed`
- `empty_response`

规则：

- 认证、权限、输入和不安全端点错误不重试。
- 网络错误、超时、429 和 5xx 最多自动重试一次。
- 用户凭据失败时，只有用户允许回退且平台路由可用才切换。
- 回退必须记录凭据来源变化，并在界面中明确提示。
- 模型下线时保留历史会话记录，但从新选择列表隐藏。
- 模型发现失败时保留表单输入，允许重新验证。
- 搜索失败时明确说明实时检索未完成，不能伪装为已核验结果。

## 测试

### 单元测试

- 凭据加密、解密、错误密钥和版本轮换。
- API 响应和日志不泄露密钥。
- 厂商模型发现结果规范化。
- 官方目录回退与能力合并。
- 用户模型、平台模型和备用模型解析顺序。
- 用户凭据调用绕过每日消息计数。
- 回退平台凭据后的额度检查和计数。
- Provider 错误分类、重试和回退判断。
- 自定义 URL、DNS、重定向和私有地址安全校验。
- 管理员角色判定。

### 集成测试

- 用户添加 API、验证、发现模型、选择模型并完成对话。
- 用户不能读取或修改其他用户凭据和偏好。
- 普通用户不能访问管理员接口。
- 管理员能更新平台连接但不能取得密钥明文。
- 用户凭据失败后按设置回退平台连接。
- 删除凭据后关联模型立即不可选。
- 聊天、视觉、Embedding、Tavily 和博查通过统一网关返回标准结果。

### 浏览器验收

- 桌面端和移动端设置页可操作。
- 添加服务弹窗始终相对视口居中。
- API Key 显示、错误和成功状态清楚。
- 模型发现期间显示加载状态，失败后可以重试。
- 会话模型切换不会改变其他会话。
- 管理员后台无权限时跳转或显示拒绝访问。
- Logo、雪花背景、站点图标和空状态使用用户提供的新资源。

## 实施顺序

1. 数据迁移、管理员授权、凭据加密和安全工具。
2. 厂商目录、适配器接口、模型发现和统一错误类型。
3. 用户连接与默认模型 API。
4. 统一模型网关、聊天路由、配额与回退。
5. 视觉、Embedding 与搜索适配。
6. 用户模型设置页面。
7. 管理员后台。
8. 品牌资源替换与响应式样式。
9. 安全检查、集成测试、生产构建和浏览器验收。

## 验收标准

- 用户无需手动输入模型名称即可完成模型接入。
- 用户密钥、平台密钥和备用路由按设计顺序工作。
- 用户密钥调用不扣每日平台消息额度。
- 所有凭据均加密保存，页面、接口和日志无法取得明文。
- 普通用户无法进入后台或访问其他用户配置。
- 管理员可以随时替换平台 API、默认模型和备用模型。
- 聊天、视觉、Embedding 和联网搜索都通过统一能力网关。
- 自定义 OpenAI-compatible 地址通过完整 SSRF 防护。
- 新 Logo 和雪花资源替换所有旧品牌资源。
- 自动化测试、生产构建和桌面/移动浏览器验收通过。

## 官方依据

- [DeepSeek 模型列表](https://api-docs.deepseek.com/zh-cn/api/list-models)
- [DeepSeek 开放平台](https://platform.deepseek.com/)
- [Kimi 开放平台文档](https://platform.moonshot.cn/docs/guide/kimi-k2-6-quickstart)
- [智谱模型概览](https://docs.bigmodel.cn/cn/guide/start/model-overview)
- [MiniMax API 概览](https://platform.minimaxi.com/docs/api-reference/api-overview)
- [腾讯混元 OpenAI 兼容接口](https://cloud.tencent.com/document/product/1729/111007)
- [阿里云百炼 OpenAI 兼容接口](https://help.aliyun.com/zh/model-studio/compatibility-of-openai-with-dashscope)
- [小米 MiMo 模型文档](https://mimo.mi.com/docs/zh-CN/quick-start/summary/model)
- [博查开放平台](https://open.bochaai.com/)
- [Tavily 文档](https://docs.tavily.com/)
