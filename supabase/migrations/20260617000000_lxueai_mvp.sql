create extension if not exists vector with schema public;
create extension if not exists pgcrypto with schema public;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '新的对话',
  model text not null default 'deepseek-v4-flash',
  pinned boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('system', 'user', 'assistant')),
  content text not null default '',
  parts jsonb,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create table public.knowledge_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  mime_type text,
  byte_size bigint not null default 0,
  storage_path text,
  text_preview text,
  status text not null default 'ready' check (status in ('processing', 'ready', 'failed', 'deleted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.knowledge_documents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  chunk_index integer not null,
  content text not null,
  token_estimate integer not null default 0,
  embedding vector(1024),
  metadata jsonb,
  created_at timestamptz not null default now(),
  unique (document_id, chunk_index)
);

create table public.tool_invocations (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.chat_sessions(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  tool_name text not null,
  input jsonb,
  output jsonb,
  created_at timestamptz not null default now()
);

create table public.usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null,
  quantity integer not null default 1,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create table public.user_quotas (
  user_id uuid primary key references auth.users(id) on delete cascade,
  daily_messages integer not null default 80,
  storage_bytes bigint not null default 52428800,
  max_file_bytes bigint not null default 8388608,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.mcp_servers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  endpoint_url text not null,
  enabled boolean not null default false,
  admin_managed boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index chat_sessions_user_updated_idx on public.chat_sessions(user_id, updated_at desc);
create index chat_messages_session_created_idx on public.chat_messages(session_id, created_at);
create index knowledge_documents_user_idx on public.knowledge_documents(user_id, updated_at desc);
create index knowledge_chunks_user_document_idx on public.knowledge_chunks(user_id, document_id);
create index knowledge_chunks_embedding_idx on public.knowledge_chunks using ivfflat (embedding vector_cosine_ops) with (lists = 100);
create index usage_events_user_type_created_idx on public.usage_events(user_id, event_type, created_at desc);

create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger chat_sessions_set_updated_at before update on public.chat_sessions for each row execute function public.set_updated_at();
create trigger knowledge_documents_set_updated_at before update on public.knowledge_documents for each row execute function public.set_updated_at();
create trigger user_quotas_set_updated_at before update on public.user_quotas for each row execute function public.set_updated_at();
create trigger mcp_servers_set_updated_at before update on public.mcp_servers for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;
alter table public.knowledge_documents enable row level security;
alter table public.knowledge_chunks enable row level security;
alter table public.tool_invocations enable row level security;
alter table public.usage_events enable row level security;
alter table public.user_quotas enable row level security;
alter table public.mcp_servers enable row level security;

create policy "profiles are user owned" on public.profiles for all to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "chat sessions are user owned" on public.chat_sessions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "chat messages are user owned" on public.chat_messages for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "knowledge documents are user owned" on public.knowledge_documents for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "knowledge chunks are user owned" on public.knowledge_chunks for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "tool invocations are user owned" on public.tool_invocations for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "usage events are user readable" on public.usage_events for select to authenticated using (user_id = auth.uid());
create policy "user quotas are user readable" on public.user_quotas for select to authenticated using (user_id = auth.uid());
create policy "mcp servers are admin managed" on public.mcp_servers for select to authenticated using (admin_managed = true and enabled = true);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.chat_sessions to authenticated;
grant select, insert, update, delete on public.chat_messages to authenticated;
grant select, insert, update, delete on public.knowledge_documents to authenticated;
grant select, insert, update, delete on public.knowledge_chunks to authenticated;
grant select, insert, update on public.tool_invocations to authenticated;
grant select on public.usage_events to authenticated;
grant select on public.user_quotas to authenticated;
grant select on public.mcp_servers to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;

  insert into public.user_quotas (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_lxueai on auth.users;
create trigger on_auth_user_created_lxueai
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.match_knowledge_chunks(
  query_embedding vector(1024),
  match_user_id uuid,
  match_count integer default 6
)
returns table (
  id uuid,
  document_id uuid,
  file_name text,
  content text,
  similarity double precision,
  chunk_index integer
)
language sql
stable
security definer
set search_path = public
as $$
  select
    kc.id,
    kc.document_id,
    kd.file_name,
    kc.content,
    1 - (kc.embedding <=> query_embedding) as similarity,
    kc.chunk_index
  from public.knowledge_chunks kc
  join public.knowledge_documents kd on kd.id = kc.document_id
  where kc.user_id = match_user_id
    and kd.user_id = match_user_id
    and kd.status = 'ready'
    and kc.embedding is not null
  order by kc.embedding <=> query_embedding
  limit least(greatest(match_count, 1), 12);
$$;

grant execute on function public.match_knowledge_chunks(vector, uuid, integer) to authenticated;
