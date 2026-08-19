create table if not exists public.poi_cache (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'amap',
  provider_poi_id text,
  city_id text not null references public.cities(id) on delete restrict,
  name text not null,
  address text,
  district text,
  lat numeric,
  lng numeric,
  categories text[] not null default '{}',
  tags text[] not null default '{}',
  raw jsonb not null default '{}'::jsonb,
  query text,
  status text not null default 'candidate' check (status in ('candidate', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(provider, provider_poi_id)
);

create table if not exists public.place_sources (
  id uuid primary key default gen_random_uuid(),
  place_id text not null references public.places(id) on delete cascade,
  source_type text not null check (source_type in ('manual', 'amap', 'user_import', 'licensed_image', 'official_site', 'other')),
  source_url text,
  title text,
  rights_note text not null,
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.guide_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  place_id text references public.places(id) on delete set null,
  provider text not null,
  model text not null,
  schema_version text not null default 'guide.v1',
  input_context jsonb not null,
  output jsonb,
  status text not null check (status in ('success', 'fallback', 'failed')),
  error_message text,
  prompt_tokens int,
  completion_tokens int,
  created_at timestamptz not null default now()
);

create table if not exists public.llm_settings (
  id text primary key default 'default',
  provider text not null default 'deepseek',
  model text not null default 'deepseek-chat',
  temperature numeric not null default 0.4,
  max_output_tokens int not null default 1600,
  schema_version text not null default 'guide.v1',
  updated_at timestamptz not null default now()
);

insert into public.llm_settings (id, provider, model, temperature, max_output_tokens, schema_version)
values ('default', 'deepseek', 'deepseek-chat', 0.4, 1600, 'guide.v1')
on conflict (id) do nothing;

create index if not exists poi_cache_city_status_idx on public.poi_cache(city_id, status);
create index if not exists poi_cache_tags_idx on public.poi_cache using gin(tags);
create index if not exists guide_runs_user_idx on public.guide_runs(user_id, created_at desc);
create index if not exists place_sources_place_idx on public.place_sources(place_id);

alter table public.poi_cache enable row level security;
alter table public.place_sources enable row level security;
alter table public.guide_runs enable row level security;
alter table public.llm_settings enable row level security;

drop policy if exists "poi_cache_public_read" on public.poi_cache;
create policy "poi_cache_public_read" on public.poi_cache for select using (true);
drop policy if exists "place_sources_public_read" on public.place_sources;
create policy "place_sources_public_read" on public.place_sources for select using (true);
drop policy if exists "guide_runs_insert_own_or_guest" on public.guide_runs;
create policy "guide_runs_insert_own_or_guest" on public.guide_runs for insert with check (user_id is null or auth.uid() = user_id);
drop policy if exists "guide_runs_select_own" on public.guide_runs;
create policy "guide_runs_select_own" on public.guide_runs for select using (user_id is null or auth.uid() = user_id);
drop policy if exists "llm_settings_public_read" on public.llm_settings;
create policy "llm_settings_public_read" on public.llm_settings for select using (true);
