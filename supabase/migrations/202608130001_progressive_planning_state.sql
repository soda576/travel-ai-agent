-- Non-destructive progressive planning state for v2 agent turns.
alter table public.conversations
  add column if not exists planning_state jsonb not null default '{}'::jsonb,
  add column if not exists current_step text not null default 'understanding';

alter table public.conversation_messages
  add column if not exists structured_payload jsonb;

-- Keep the existing table and rows, but allow the v2 clarification and
-- confirmation message kinds used by the progressive UI.
alter table public.conversation_messages
  drop constraint if exists conversation_messages_kind_check;

alter table public.conversation_messages
  add constraint conversation_messages_kind_check
  check (kind in ('text', 'guide', 'status', 'question', 'confirmation'));

alter table public.plan_sessions
  add column if not exists travel_end_date date;

-- Existing ownership policies continue to protect these columns because they
-- live on tables already guarded by auth.uid() = user_id.
