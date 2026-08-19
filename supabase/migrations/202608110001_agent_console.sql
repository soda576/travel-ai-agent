-- Migration: 202608110001_agent_console.sql
-- Description: Add travel agent console tables, trips, items, attachments, runs and RLS policies

create table if not exists public.conversations (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  city_id text not null,
  status text not null check (status in ('planning', 'needs_confirmation', 'saved', 'completed')),
  latest_plan_session_id text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create table if not exists public.conversation_messages (
  id text primary key,
  conversation_id text references public.conversations(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  role text not null check (role in ('user', 'assistant', 'system')),
  kind text not null check (kind in ('text', 'guide', 'status')),
  content text not null,
  attachment_ids text[] default '{}',
  source_audit jsonb default '[]'::jsonb,
  created_at timestamptz default now() not null
);

create table if not exists public.conversation_attachments (
  id text primary key,
  conversation_id text references public.conversations(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  mime_type text not null,
  size bigint not null,
  source_type text not null check (source_type in ('file', 'link', 'text')),
  source_url text,
  extracted_text text,
  summary text,
  status text not null check (status in ('ready', 'processing', 'unsupported', 'error')),
  created_at timestamptz default now() not null
);

create table if not exists public.agent_runs (
  id text primary key,
  conversation_id text references public.conversations(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  status text not null check (status in ('running', 'ready', 'fallback', 'error')),
  started_at timestamptz default now() not null,
  completed_at timestamptz
);

create table if not exists public.agent_run_events (
  id text primary key,
  agent_run_id text references public.agent_runs(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  sequence integer not null,
  stage text not null,
  label text not null,
  detail text,
  tool_name text,
  source text,
  status text not null check (status in ('running', 'ready', 'fallback', 'error')),
  started_at timestamptz default now() not null,
  completed_at timestamptz,
  unique (agent_run_id, sequence)
);

create table if not exists public.trips (
  id text primary key,
  conversation_id text references public.conversations(id) on delete set null,
  plan_session_id text not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  city_id text not null,
  status text not null check (status in ('draft', 'upcoming', 'active', 'completed')),
  start_date text,
  end_date text,
  place_ids text[] default '{}',
  progress integer default 0 not null,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null,
  completed_at timestamptz
);

create table if not exists public.trip_items (
  id text primary key,
  trip_id text references public.trips(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  day_index integer default 0 not null,
  position integer not null,
  time text,
  title text not null,
  description text,
  place_id text,
  status text not null check (status in ('pending', 'completed')),
  completed_at timestamptz
);

-- Indexes
create index if not exists idx_trip_items_trip_position on public.trip_items(trip_id, position);
create index if not exists idx_agent_run_events_run_seq on public.agent_run_events(agent_run_id, sequence);

-- Enable RLS on all 7 tables
alter table public.conversations enable row level security;
alter table public.conversation_messages enable row level security;
alter table public.conversation_attachments enable row level security;
alter table public.agent_runs enable row level security;
alter table public.agent_run_events enable row level security;
alter table public.trips enable row level security;
alter table public.trip_items enable row level security;

-- Row Level Security Policies
drop policy if exists "Users can manage own conversations" on public.conversations;
create policy "Users can manage own conversations"
  on public.conversations for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can manage own conversation_messages" on public.conversation_messages;
create policy "Users can manage own conversation_messages"
  on public.conversation_messages for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can manage own conversation_attachments" on public.conversation_attachments;
create policy "Users can manage own conversation_attachments"
  on public.conversation_attachments for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can manage own agent_runs" on public.agent_runs;
create policy "Users can manage own agent_runs"
  on public.agent_runs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can manage own agent_run_events" on public.agent_run_events;
create policy "Users can manage own agent_run_events"
  on public.agent_run_events for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can manage own trips" on public.trips;
create policy "Users can manage own trips"
  on public.trips for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can manage own trip_items" on public.trip_items;
create policy "Users can manage own trip_items"
  on public.trip_items for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
