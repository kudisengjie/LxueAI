create table public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.chat_sessions(id) on delete cascade,
  message_id uuid references public.chat_messages(id) on delete set null,
  kind text not null default 'image' check (kind = 'image'),
  mime_type text not null,
  byte_size bigint not null check (byte_size > 0),
  storage_path text not null,
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  analysis jsonb,
  status text not null default 'uploaded'
    check (status in ('uploaded', 'analyzing', 'ready', 'failed')),
  created_at timestamptz not null default now()
);

create table public.web_search_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.chat_sessions(id) on delete set null,
  query text not null check (char_length(query) between 1 and 500),
  provider text not null check (char_length(provider) between 1 and 80),
  results jsonb not null default '[]'::jsonb,
  duration_ms integer not null default 0 check (duration_ms >= 0),
  status text not null check (status in ('success', 'failed')),
  error_code text,
  created_at timestamptz not null default now()
);

create index message_attachments_user_session_idx
  on public.message_attachments(user_id, session_id, created_at desc);

create index web_search_events_user_created_idx
  on public.web_search_events(user_id, created_at desc);

alter table public.message_attachments enable row level security;
alter table public.web_search_events enable row level security;

create policy "attachments are user readable"
  on public.message_attachments
  for select
  to authenticated
  using (user_id = auth.uid());

create policy "attachments are user deletable"
  on public.message_attachments
  for delete
  to authenticated
  using (user_id = auth.uid());

create policy "search events are user readable"
  on public.web_search_events
  for select
  to authenticated
  using (user_id = auth.uid());

grant select, delete on public.message_attachments to authenticated;
grant select on public.web_search_events to authenticated;

grant select, insert, update, delete
  on public.message_attachments
  to service_role;

grant select, insert, update, delete
  on public.web_search_events
  to service_role;

grant usage on schema public to service_role;

grant select, insert, update, delete
  on public.profiles,
     public.chat_sessions,
     public.chat_messages,
     public.knowledge_documents,
     public.knowledge_chunks,
     public.tool_invocations,
     public.usage_events,
     public.user_quotas,
     public.mcp_servers
  to service_role;

grant execute
  on function public.match_knowledge_chunks(vector, uuid, integer)
  to service_role;
