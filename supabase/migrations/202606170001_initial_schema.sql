create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  nickname text not null default '周末玩家',
  avatar_url text,
  home_city_id text not null default 'beijing',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cities (
  id text primary key,
  name text not null,
  country text not null,
  region text,
  center_lat numeric not null,
  center_lng numeric not null,
  timezone text not null,
  currency text,
  language text not null,
  is_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.places (
  id text primary key,
  city_id text not null references public.cities(id) on delete restrict,
  name text not null,
  district text not null,
  address text not null,
  lat numeric,
  lng numeric,
  categories text[] not null default '{}',
  tags text[] not null default '{}',
  description text not null,
  recommendation text not null,
  best_for text[] not null default '{}',
  suitable_weather text[] not null default '{}',
  suitable_time text[] not null default '{}',
  estimated_duration_hours numeric not null,
  estimated_cost_level text not null check (estimated_cost_level in ('free', 'low', 'medium', 'high')),
  estimated_cost_text text not null,
  indoor_outdoor text not null check (indoor_outdoor in ('indoor', 'outdoor', 'mixed')),
  crowd_level text not null check (crowd_level in ('low', 'medium', 'high')),
  reservation_required boolean not null default false,
  opening_hours_text text not null,
  photo_url text,
  nearby_place_ids text[] not null default '{}',
  is_hidden_gem boolean not null default false,
  is_date_friendly boolean not null default false,
  is_family_friendly boolean not null default false,
  is_night_friendly boolean not null default false,
  source_note text,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  current_city_id text not null references public.cities(id),
  common_origins text[] not null default array['家', '公司', '学校', '地铁站'],
  favorite_tags text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table if not exists public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  place_id text not null references public.places(id) on delete cascade,
  city_id text not null references public.cities(id) on delete restrict,
  note text,
  tags text[] not null default '{}',
  added_at timestamptz not null default now(),
  unique(user_id, place_id)
);

create table if not exists public.visit_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  place_id text not null references public.places(id) on delete cascade,
  city_id text not null references public.cities(id) on delete restrict,
  visited_at date not null,
  companion text check (companion in ('alone', 'couple', 'friends', 'family', 'parentChild', 'other')),
  note text,
  photo_urls text[] not null default '{}',
  rating int check (rating between 1 and 5),
  mood_tags text[] not null default '{}',
  cost numeric,
  would_go_again boolean,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, place_id)
);

create table if not exists public.inspiration_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  source text not null,
  source_url text,
  title text not null,
  summary text,
  place_names text[] not null default '{}',
  tags text[] not null default '{}',
  image_url text,
  rights_note text not null,
  created_at timestamptz not null default now()
);

create index if not exists places_city_idx on public.places(city_id);
create index if not exists places_tags_idx on public.places using gin(tags);
create index if not exists places_categories_idx on public.places using gin(categories);
create index if not exists wishlist_user_idx on public.wishlist_items(user_id);
create index if not exists visits_user_idx on public.visit_records(user_id);

alter table public.profiles enable row level security;
alter table public.cities enable row level security;
alter table public.places enable row level security;
alter table public.user_preferences enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.visit_records enable row level security;
alter table public.inspiration_items enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);

drop policy if exists "cities_public_read" on public.cities;
create policy "cities_public_read" on public.cities for select using (true);
drop policy if exists "places_public_read" on public.places;
create policy "places_public_read" on public.places for select using (true);

drop policy if exists "preferences_own_all" on public.user_preferences;
create policy "preferences_own_all" on public.user_preferences for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "wishlist_own_all" on public.wishlist_items;
create policy "wishlist_own_all" on public.wishlist_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "visits_own_all" on public.visit_records;
create policy "visits_own_all" on public.visit_records for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "inspiration_read_own_or_public" on public.inspiration_items;
create policy "inspiration_read_own_or_public" on public.inspiration_items for select using (user_id is null or auth.uid() = user_id);
drop policy if exists "inspiration_insert_own" on public.inspiration_items;
create policy "inspiration_insert_own" on public.inspiration_items for insert with check (user_id is null or auth.uid() = user_id);

insert into public.cities (id, name, country, region, center_lat, center_lng, timezone, currency, language, is_enabled)
values ('beijing', '北京', '中国', '华北', 39.9042, 116.4074, 'Asia/Shanghai', 'CNY', 'zh-CN', true)
on conflict (id) do update set
  name = excluded.name,
  country = excluded.country,
  region = excluded.region,
  center_lat = excluded.center_lat,
  center_lng = excluded.center_lng,
  timezone = excluded.timezone,
  currency = excluded.currency,
  language = excluded.language,
  is_enabled = excluded.is_enabled,
  updated_at = now();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, nickname)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'nickname', '周末玩家'))
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id, current_city_id, favorite_tags)
  values (new.id, 'beijing', array['拍照', '咖啡', 'Citywalk'])
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
