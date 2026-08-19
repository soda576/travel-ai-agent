create table if not exists plan_sessions (
  id uuid primary key,
  user_id uuid references auth.users(id) on delete cascade,
  city_id text not null,
  destination text not null,
  origin text,
  travel_date date,
  companion text,
  budget_level text,
  mode text not null default 'manual',
  theme text not null default 'realistic',
  candidate_place_names text[] not null default '{}',
  selected_place_ids text[] not null default '{}',
  summary text,
  weather_advice text,
  budget_text text,
  timeline jsonb not null default '[]'::jsonb,
  transport_options jsonb not null default '[]'::jsonb,
  source_audit jsonb not null default '[]'::jsonb,
  generated_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists plan_sessions_user_updated_idx on plan_sessions(user_id, updated_at desc);

alter table plan_sessions enable row level security;

drop policy if exists "Users can read own plan sessions" on plan_sessions;
create policy "Users can read own plan sessions"
  on plan_sessions for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own plan sessions" on plan_sessions;
create policy "Users can insert own plan sessions"
  on plan_sessions for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own plan sessions" on plan_sessions;
create policy "Users can update own plan sessions"
  on plan_sessions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own plan sessions" on plan_sessions;
create policy "Users can delete own plan sessions"
  on plan_sessions for delete
  using (auth.uid() = user_id);

create table if not exists feedback_items (
  id uuid primary key,
  user_id uuid references auth.users(id) on delete set null,
  feedback_type text not null,
  target_type text not null,
  target_id text,
  message text not null,
  contact text,
  status text not null default 'pending',
  sync_source text not null default 'supabase',
  created_at timestamptz not null default now()
);

create index if not exists feedback_items_user_created_idx on feedback_items(user_id, created_at desc);
create index if not exists feedback_items_target_idx on feedback_items(target_type, target_id);

alter table feedback_items enable row level security;

drop policy if exists "Users can read own feedback" on feedback_items;
create policy "Users can read own feedback"
  on feedback_items for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own feedback" on feedback_items;
create policy "Users can insert own feedback"
  on feedback_items for insert
  with check (auth.uid() = user_id);
