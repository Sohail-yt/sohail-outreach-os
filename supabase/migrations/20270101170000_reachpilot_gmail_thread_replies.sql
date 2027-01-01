alter table public.reachpilot_scheduled_emails add column if not exists thread_id text, add column if not exists reply_to_message_id text, add column if not exists references_header text;
create index if not exists reachpilot_scheduled_emails_thread_idx on public.reachpilot_scheduled_emails(user_id,contact_id,thread_id) where thread_id is not null;
