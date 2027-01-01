# ReachPilot Supabase schema snapshot

Read-only introspection of the live `reachpilot` project. This is a schema/function snapshot, not a replayable migration. No row data, OAuth credentials, Vault secret values, or cron token values are included.

Project ref: `gtvbcxhhtqsikxynkkji`  
Region: `ap-south-1`  
Existing migration: `20261231220403_reachpilot_online_storage_and_followups`

## Tables

### `reachpilot_collections`

| Column | Type | Nullable | Default |
|---|---|---|---|
| `user_id` | uuid | NO | — |
| `collection` | text | NO | — |
| `payload` | jsonb | NO | '[]'::jsonb |
| `updated_at` | timestamp with time zone | NO | now() |

### `reachpilot_gmail_connections`

| Column | Type | Nullable | Default |
|---|---|---|---|
| `user_id` | uuid | NO | — |
| `gmail_email` | text | NO | — |
| `refresh_token_ciphertext` | text | YES | — |
| `token_nonce` | text | YES | — |
| `token_key_version` | integer | NO | 1 |
| `granted_scopes` | ARRAY | NO | '{}'::text[] |
| `connected_at` | timestamp with time zone | NO | now() |
| `updated_at` | timestamp with time zone | NO | now() |
| `vault_secret_id` | uuid | YES | — |

### `reachpilot_scheduled_emails`

| Column | Type | Nullable | Default |
|---|---|---|---|
| `id` | uuid | NO | gen_random_uuid() |
| `user_id` | uuid | NO | — |
| `contact_id` | text | NO | — |
| `application_id` | text | NO | — |
| `email_kind` | text | NO | — |
| `to_email` | text | NO | — |
| `subject` | text | NO | — |
| `body` | text | NO | — |
| `due_at` | timestamp with time zone | NO | — |
| `status` | text | NO | 'pending'::text |
| `attempt_count` | integer | NO | 0 |
| `last_error` | text | YES | — |
| `created_at` | timestamp with time zone | NO | now() |
| `sent_at` | timestamp with time zone | YES | — |

## RLS policies

- `reachpilot_collections` / `Users can create their own ReachPilot collections`: INSERT; roles authenticated; USING —; WITH CHECK (auth.uid() = user_id)
- `reachpilot_collections` / `Users can delete their own ReachPilot collections`: DELETE; roles authenticated; USING (auth.uid() = user_id); WITH CHECK —
- `reachpilot_collections` / `Users can update their own ReachPilot collections`: UPDATE; roles authenticated; USING (auth.uid() = user_id); WITH CHECK (auth.uid() = user_id)
- `reachpilot_collections` / `Users can view their own ReachPilot collections`: SELECT; roles authenticated; USING (auth.uid() = user_id); WITH CHECK —

## Database function definitions

### `reachpilot_claim_due_emails(batch_size integer)`

```sql
CREATE OR REPLACE FUNCTION public.reachpilot_claim_due_emails(batch_size integer DEFAULT 25)
 RETURNS SETOF reachpilot_scheduled_emails
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  update public.reachpilot_scheduled_emails as jobs
  set status = 'sending',
      attempt_count = attempt_count + 1
  where jobs.id in (
    select candidate.id
    from public.reachpilot_scheduled_emails as candidate
    where candidate.status in ('pending', 'failed')
      and candidate.due_at <= now()
      and candidate.attempt_count < 5
    order by candidate.due_at
    for update skip locked
    limit greatest(1, least(batch_size, 100))
  )
  returning jobs.*;
$function$

```

### `reachpilot_get_cron_token()`

```sql
CREATE OR REPLACE FUNCTION public.reachpilot_get_cron_token()
 RETURNS text
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'vault'
AS $function$
  select decrypted_secret from vault.decrypted_secrets where name = 'reachpilot_cron_token' limit 1;
$function$

```

### `reachpilot_get_gmail_refresh_token(p_user_id uuid)`

```sql
CREATE OR REPLACE FUNCTION public.reachpilot_get_gmail_refresh_token(p_user_id uuid)
 RETURNS text
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'vault'
AS $function$
  select s.decrypted_secret
  from public.reachpilot_gmail_connections c
  join vault.decrypted_secrets s on s.id = c.vault_secret_id
  where c.user_id = p_user_id
  limit 1;
$function$

```

### `reachpilot_store_gmail_token(p_user_id uuid, p_gmail_email text, p_refresh_token text, p_scopes text[])`

```sql
CREATE OR REPLACE FUNCTION public.reachpilot_store_gmail_token(p_user_id uuid, p_gmail_email text, p_refresh_token text, p_scopes text[] DEFAULT ARRAY[]::text[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'vault'
AS $function$
declare
  v_secret_id uuid;
  v_name text;
begin
  if p_user_id is null or coalesce(p_refresh_token, '') = '' then
    raise exception 'A user and Google refresh token are required';
  end if;
  v_name := 'reachpilot-gmail-' || p_user_id::text;
  select vault_secret_id into v_secret_id
    from public.reachpilot_gmail_connections
    where user_id = p_user_id
    for update;
  if v_secret_id is null then
    v_secret_id := vault.create_secret(p_refresh_token, v_name, 'ReachPilot Gmail refresh token');
  else
    perform vault.update_secret(v_secret_id, p_refresh_token, v_name, 'ReachPilot Gmail refresh token');
  end if;
  insert into public.reachpilot_gmail_connections
    (user_id, gmail_email, refresh_token_ciphertext, token_nonce, token_key_version, granted_scopes, vault_secret_id, connected_at, updated_at)
  values
    (p_user_id, lower(p_gmail_email), null, null, 1, coalesce(p_scopes, array[]::text[]), v_secret_id, now(), now())
  on conflict (user_id) do update set
    gmail_email = excluded.gmail_email,
    refresh_token_ciphertext = null,
    token_nonce = null,
    granted_scopes = excluded.granted_scopes,
    vault_secret_id = excluded.vault_secret_id,
    updated_at = now();
end;
$function$

```
