-- Keep cloud conversation messages aligned with the local plan snapshot contract.
alter table public.conversation_messages
  add column if not exists plan_session_id text,
  add column if not exists plan_session_snapshot jsonb;
