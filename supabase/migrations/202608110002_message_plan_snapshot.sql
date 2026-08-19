-- Add plan_session_id and plan_session_snapshot columns to conversation_messages
alter table public.conversation_messages
  add column if not exists plan_session_id text,
  add column if not exists plan_session_snapshot jsonb;
