-- Persist the evidence and deterministic verification that produced a guide.
alter table public.guide_runs
  add column if not exists evidence jsonb not null default '[]'::jsonb,
  add column if not exists verification jsonb,
  add column if not exists planning_state jsonb;

-- Guest runs may be inserted for operational fallback, but their context (which
-- may include an origin) must never be readable through the client RLS policy.
drop policy if exists "guide_runs_select_own" on public.guide_runs;
create policy "guide_runs_select_own" on public.guide_runs
  for select
  using (user_id is not null and auth.uid() = user_id);
