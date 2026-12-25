-- Free notifications. It only adds two small tables and one timer; it changes nothing that exists.

-- One row per phone: where to send, and when. No workout names, no numbers.
create table if not exists public.forge_push (
  endpoint text        primary key check (length(endpoint) < 1000),
  user_id  uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  due      jsonb       not null default '[]'::jsonb check (jsonb_typeof(due) = 'array' and length(due::text) < 8000),
  last     bigint      not null default 0
);
alter table public.forge_push enable row level security;
revoke all on public.forge_push from anon, authenticated;
grant select, delete on public.forge_push to authenticated;
grant insert (endpoint, user_id, due), update (endpoint, user_id, due) on public.forge_push to authenticated;
grant select, insert, update, delete on public.forge_push to service_role;
drop policy if exists "own phones" on public.forge_push;
create policy "own phones" on public.forge_push for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- The key pair that signs each nudge. The "push" function makes it once. No policy on purpose: the app can never read it.
create table if not exists public.forge_push_key (
  id  int   primary key default 1 check (id = 1),
  jwk jsonb not null
);
alter table public.forge_push_key enable row level security;
revoke all on public.forge_push_key from anon, authenticated;
grant select, insert on public.forge_push_key to service_role;

-- Every 15 minutes, and only when a phone has asked for notifications. It uses the key the hourly WHOOP job already has.
select cron.schedule('forge-push', '*/15 * * * *', $job$
  select net.http_post(
    url := 'https://pmrcgctoriuysqfsmnjd.supabase.co/functions/v1/push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-forge-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'forge_cron')),
    body := '{"do":"send"}'::jsonb,
    timeout_milliseconds := 30000)
  where exists (select 1 from public.forge_push);
$job$);
