-- Restrict profile writes to safe self-service columns. The existing RLS
-- policy still limits updates to the authenticated user's own row.
revoke insert, update, delete on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;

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
  capabilities text[] not null default '{}'::text[]
    check (
      capabilities <@ array[
        'chat',
        'reasoning',
        'vision',
        'tools',
        'embedding',
        'web_search'
      ]::text[]
    ),
  context_window integer check (context_window is null or context_window > 0),
  source text not null check (source in ('provider_api', 'official_catalog')),
  availability text not null default 'unverified'
    check (availability in ('available', 'unverified', 'unavailable')),
  admin_enabled boolean not null default true,
  catalog_version text not null,
  last_discovered_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider_id, model_id),
  unique (id, provider_id)
);

create table public.platform_provider_credentials (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.ai_providers(id) on delete cascade,
  encrypted_secret text not null,
  encryption_nonce text not null,
  encryption_tag text not null,
  encryption_version integer not null default 1 check (encryption_version > 0),
  secret_fingerprint text not null,
  secret_last4 text not null check (char_length(secret_last4) = 4),
  base_url text,
  enabled boolean not null default true,
  allow_fallback boolean not null default true,
  last_validation_status text not null default 'unverified'
    check (last_validation_status in ('unverified', 'valid', 'invalid', 'unavailable')),
  last_validated_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider_id),
  unique (id, provider_id)
);

create table public.user_provider_credentials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider_id uuid not null references public.ai_providers(id) on delete cascade,
  encrypted_secret text not null,
  encryption_nonce text not null,
  encryption_tag text not null,
  encryption_version integer not null default 1 check (encryption_version > 0),
  secret_fingerprint text not null,
  secret_last4 text not null check (char_length(secret_last4) = 4),
  base_url text,
  enabled boolean not null default true,
  allow_platform_fallback boolean not null default true,
  last_validation_status text not null default 'unverified'
    check (last_validation_status in ('unverified', 'valid', 'invalid', 'unavailable')),
  last_validated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider_id),
  unique (id, provider_id)
);

create table public.credential_models (
  id uuid primary key default gen_random_uuid(),
  user_credential_id uuid,
  platform_credential_id uuid,
  provider_id uuid not null references public.ai_providers(id) on delete cascade,
  provider_model_id uuid not null,
  model_id text not null,
  display_name text not null,
  capabilities text[] not null default '{}'::text[]
    check (
      capabilities <@ array[
        'chat',
        'reasoning',
        'vision',
        'tools',
        'embedding',
        'web_search'
      ]::text[]
    ),
  context_window integer check (context_window is null or context_window > 0),
  source text not null check (source in ('provider_api', 'official_catalog')),
  metadata jsonb not null default '{}'::jsonb,
  enabled boolean not null default true,
  discovery_status text not null default 'available'
    check (discovery_status in ('available', 'unverified', 'unavailable')),
  last_checked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((user_credential_id is null) <> (platform_credential_id is null)),
  constraint credential_models_provider_model_provider_fkey
    foreign key (provider_model_id, provider_id)
    references public.ai_provider_models(id, provider_id)
    on delete cascade,
  constraint credential_models_user_credential_provider_fkey
    foreign key (user_credential_id, provider_id)
    references public.user_provider_credentials(id, provider_id)
    on delete cascade,
  constraint credential_models_platform_credential_provider_fkey
    foreign key (platform_credential_id, provider_id)
    references public.platform_provider_credentials(id, provider_id)
    on delete cascade,
  unique nulls not distinct (
    user_credential_id,
    platform_credential_id,
    provider_model_id
  )
);

create table public.model_preferences (
  id uuid primary key default gen_random_uuid(),
  scope text not null check (scope in ('user', 'platform')),
  user_id uuid references auth.users(id) on delete cascade,
  capability text not null
    check (
      capability in (
        'chat',
        'reasoning',
        'vision',
        'tools',
        'embedding',
        'web_search'
      )
    ),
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
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.ai_platform_settings (id)
values (true);

create table public.provider_usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  session_id uuid references public.chat_sessions(id) on delete set null,
  provider_id uuid not null references public.ai_providers(id),
  provider_model_id uuid,
  capability text not null
    check (
      capability in (
        'chat',
        'reasoning',
        'vision',
        'tools',
        'embedding',
        'web_search'
      )
    ),
  credential_source text not null check (credential_source in ('user', 'platform')),
  status text not null check (status in ('success', 'failed', 'aborted')),
  error_code text,
  duration_ms integer not null default 0 check (duration_ms >= 0),
  input_tokens integer check (input_tokens is null or input_tokens >= 0),
  output_tokens integer check (output_tokens is null or output_tokens >= 0),
  created_at timestamptz not null default now(),
  constraint provider_usage_events_provider_model_provider_fkey
    foreign key (provider_model_id, provider_id)
    references public.ai_provider_models(id, provider_id)
);

create table public.admin_audit_events (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  safe_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.api_rate_limit_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  ip_hash text not null,
  action text not null,
  created_at timestamptz not null default now()
);

alter table public.chat_sessions
  add column provider_model_id uuid references public.ai_provider_models(id);

create index ai_provider_models_provider_status_idx
  on public.ai_provider_models(
    provider_id,
    source,
    admin_enabled,
    availability
  );

create index platform_provider_credentials_created_by_idx
  on public.platform_provider_credentials(created_by);

create index user_provider_credentials_owner_enabled_idx
  on public.user_provider_credentials(user_id, enabled);

create index user_provider_credentials_provider_idx
  on public.user_provider_credentials(provider_id);

create index credential_models_user_credential_idx
  on public.credential_models(user_credential_id, provider_id)
  where user_credential_id is not null;

create index credential_models_platform_credential_idx
  on public.credential_models(platform_credential_id, provider_id)
  where platform_credential_id is not null;

create index credential_models_provider_model_idx
  on public.credential_models(provider_model_id, provider_id);

create index credential_models_provider_source_status_idx
  on public.credential_models(provider_id, source, discovery_status);

create index model_preferences_user_scope_idx
  on public.model_preferences(scope, user_id)
  where scope = 'user';

create index model_preferences_provider_model_idx
  on public.model_preferences(provider_model_id);

create index ai_platform_settings_updated_by_idx
  on public.ai_platform_settings(updated_by)
  where updated_by is not null;

create index provider_usage_events_user_created_idx
  on public.provider_usage_events(user_id, created_at desc);

create index provider_usage_events_provider_created_idx
  on public.provider_usage_events(provider_id, created_at desc);

create index provider_usage_events_session_idx
  on public.provider_usage_events(session_id)
  where session_id is not null;

create index provider_usage_events_provider_model_idx
  on public.provider_usage_events(provider_model_id, provider_id)
  where provider_model_id is not null;

create index admin_audit_events_created_idx
  on public.admin_audit_events(created_at desc);

create index admin_audit_events_admin_user_idx
  on public.admin_audit_events(admin_user_id);

create index api_rate_limit_events_action_ip_user_created_idx
  on public.api_rate_limit_events(action, ip_hash, user_id, created_at desc);

create index api_rate_limit_events_user_idx
  on public.api_rate_limit_events(user_id)
  where user_id is not null;

create index chat_sessions_provider_model_idx
  on public.chat_sessions(provider_model_id)
  where provider_model_id is not null;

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

create trigger credential_models_set_updated_at
  before update on public.credential_models
  for each row execute function public.set_updated_at();

create trigger model_preferences_set_updated_at
  before update on public.model_preferences
  for each row execute function public.set_updated_at();

create trigger ai_platform_settings_set_updated_at
  before update on public.ai_platform_settings
  for each row execute function public.set_updated_at();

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
  on public.ai_providers
  for select
  to authenticated
  using (enabled);

create policy "enabled models are readable"
  on public.ai_provider_models
  for select
  to authenticated
  using (
    source = 'official_catalog'
    and admin_enabled
    and availability <> 'unavailable'
    and exists (
      select 1
      from public.ai_providers provider
      where provider.id = ai_provider_models.provider_id
        and provider.enabled
    )
  );

create policy "users read own model preferences"
  on public.model_preferences
  for select
  to authenticated
  using (
    scope = 'user'
    and user_id = (select auth.uid())
  );

create policy "users read own provider usage"
  on public.provider_usage_events
  for select
  to authenticated
  using (user_id = (select auth.uid()));

revoke all privileges on table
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
from anon, authenticated;

grant select on table
  public.ai_providers,
  public.ai_provider_models,
  public.model_preferences,
  public.provider_usage_events
to authenticated;

grant select, insert, update, delete on table
  public.ai_providers,
  public.ai_provider_models,
  public.platform_provider_credentials,
  public.user_provider_credentials,
  public.credential_models,
  public.model_preferences,
  public.ai_platform_settings
to service_role;

revoke all privileges on table
  public.provider_usage_events,
  public.admin_audit_events,
  public.api_rate_limit_events
from service_role;

grant select, insert on table
  public.provider_usage_events,
  public.admin_audit_events,
  public.api_rate_limit_events
to service_role;

insert into public.ai_providers (
  slug,
  display_name,
  kind,
  official_url,
  api_key_url,
  default_base_url,
  supports_dynamic_discovery
)
values
  (
    'deepseek',
    'DeepSeek',
    'llm',
    'https://www.deepseek.com/',
    'https://platform.deepseek.com/',
    'https://api.deepseek.com',
    true
  ),
  (
    'kimi',
    'Kimi',
    'llm',
    'https://www.kimi.com/',
    'https://platform.kimi.com/',
    'https://api.moonshot.cn/v1',
    true
  ),
  (
    'zhipu',
    '智谱',
    'llm',
    'https://www.bigmodel.cn/',
    'https://open.bigmodel.cn/usercenter/apikeys',
    'https://open.bigmodel.cn/api/paas/v4',
    true
  ),
  (
    'minimax',
    'MiniMax',
    'llm',
    'https://www.minimaxi.com/',
    'https://platform.minimaxi.com/user-center/basic-information/interface-key',
    'https://api.minimaxi.com/v1',
    true
  ),
  (
    'hunyuan',
    '腾讯混元',
    'llm',
    'https://hunyuan.tencent.com/',
    'https://console.cloud.tencent.com/hunyuan/api-key',
    'https://api.hunyuan.cloud.tencent.com/v1',
    true
  ),
  (
    'qwen',
    '阿里千问',
    'llm',
    'https://tongyi.aliyun.com/',
    'https://bailian.console.aliyun.com/',
    'https://dashscope.aliyuncs.com/compatible-mode/v1',
    true
  ),
  (
    'mimo',
    '小米 MiMo',
    'llm',
    'https://mimo.mi.com/',
    'https://mimo.mi.com/',
    'https://api.xiaomimimo.com/v1',
    true
  ),
  (
    'tavily',
    'Tavily',
    'search',
    'https://tavily.com/',
    'https://app.tavily.com/',
    'https://api.tavily.com',
    false
  ),
  (
    'bocha',
    '博查',
    'search',
    'https://open.bochaai.com/',
    'https://open.bochaai.com/',
    'https://api.bochaai.com/v1',
    false
  ),
  (
    'custom-openai',
    '自定义 OpenAI-compatible',
    'custom',
    'https://platform.openai.com/docs/api-reference',
    'https://platform.openai.com/api-keys',
    null,
    true
  );

with model_seed (
  provider_slug,
  model_id,
  display_name,
  capabilities
) as (
  values
    (
      'deepseek',
      'deepseek-v4-flash',
      'DeepSeek V4 Flash',
      array['chat', 'reasoning', 'tools']::text[]
    ),
    (
      'deepseek',
      'deepseek-v4-pro',
      'DeepSeek V4 Pro',
      array['chat', 'reasoning', 'tools']::text[]
    ),
    (
      'kimi',
      'kimi-k2.6',
      'Kimi K2.6',
      array['chat', 'reasoning', 'vision', 'tools']::text[]
    ),
    (
      'zhipu',
      'glm-5.2',
      'GLM-5.2',
      array['chat', 'reasoning', 'tools']::text[]
    ),
    (
      'zhipu',
      'glm-5v-turbo',
      'GLM-5V Turbo',
      array['chat', 'reasoning', 'vision', 'tools']::text[]
    ),
    (
      'zhipu',
      'embedding-3',
      'Embedding-3',
      array['embedding']::text[]
    ),
    (
      'minimax',
      'MiniMax-M3',
      'MiniMax M3',
      array['chat', 'reasoning', 'tools']::text[]
    ),
    (
      'minimax',
      'MiniMax-M2.7-highspeed',
      'MiniMax M2.7 Highspeed',
      array['chat', 'reasoning', 'tools']::text[]
    ),
    (
      'hunyuan',
      'hunyuan-turbos-latest',
      '混元 TurboS',
      array['chat', 'tools']::text[]
    ),
    (
      'hunyuan',
      'hunyuan-vision',
      '混元 Vision',
      array['chat', 'vision']::text[]
    ),
    (
      'qwen',
      'qwen-plus',
      'Qwen Plus',
      array['chat', 'tools']::text[]
    ),
    (
      'mimo',
      'mimo-v2.5',
      'MiMo V2.5',
      array['chat', 'reasoning', 'tools']::text[]
    ),
    (
      'mimo',
      'mimo-v2.5-pro',
      'MiMo V2.5 Pro',
      array['chat', 'reasoning', 'tools']::text[]
    )
)
insert into public.ai_provider_models (
  provider_id,
  model_id,
  display_name,
  capabilities,
  source,
  availability,
  catalog_version
)
select
  provider.id,
  seed.model_id,
  seed.display_name,
  seed.capabilities,
  'official_catalog',
  'unverified',
  '2026-06-19'
from model_seed seed
join public.ai_providers provider
  on provider.slug = seed.provider_slug;
