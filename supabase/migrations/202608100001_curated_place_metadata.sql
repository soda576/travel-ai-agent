alter table public.places
  add column if not exists image_rights_note text,
  add column if not exists last_verified_at date,
  add column if not exists curation_status text not null default 'curated'
    check (curation_status in ('curated', 'needsReview', 'amapCandidate')),
  add column if not exists second_stop_note text,
  add column if not exists aliases text[] not null default '{}';

create index if not exists places_aliases_idx on public.places using gin(aliases);
