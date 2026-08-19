-- Keep trip completion provenance without changing existing visit records.
alter table public.visit_records
  add column if not exists source_trip_id text;

create index if not exists idx_visit_records_source_trip
  on public.visit_records(source_trip_id);
