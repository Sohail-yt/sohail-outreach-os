alter table public.reachpilot_scheduled_emails
  add column if not exists sequence_no integer not null default 1;

alter table public.reachpilot_scheduled_emails
  drop constraint if exists reachpilot_scheduled_emails_user_id_contact_id_email_kind_key;

create unique index if not exists reachpilot_scheduled_emails_sequence_key
  on public.reachpilot_scheduled_emails (user_id, contact_id, email_kind, sequence_no);

create index if not exists reachpilot_scheduled_emails_due_pending_idx
  on public.reachpilot_scheduled_emails (due_at)
  where status = 'pending';

create or replace function public.reachpilot_claim_due_emails(batch_size integer default 25)
returns setof public.reachpilot_scheduled_emails
language sql
security definer
set search_path = 'public'
as $function$
  update public.reachpilot_scheduled_emails as jobs
  set status = 'sending',
      attempt_count = jobs.attempt_count + 1
  where jobs.id in (
    select candidate.id
    from public.reachpilot_scheduled_emails as candidate
    where candidate.status in ('pending', 'failed')
      and candidate.due_at <= now()
      and candidate.attempt_count < 5
    order by candidate.due_at, candidate.sequence_no
    for update skip locked
    limit greatest(1, least(batch_size, 100))
  )
  returning jobs.*;
$function$;
