-- Every hour, ask the "whoop" function to save new WHOOP scores, also while FORGE is closed.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- A random key made here and kept encrypted. Only the job and the function use it; nobody has to see or copy it.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'forge_cron') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'forge_cron', 'FORGE: lets the hourly job call the whoop function');
  end if;
end $$;

create or replace function public.forge_cron_ok(key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'forge_cron' and decrypted_secret = key);
$$;
revoke all on function public.forge_cron_ok(text) from public, anon, authenticated;
grant execute on function public.forge_cron_ok(text) to service_role;

-- 7 minutes past each hour. Running this again replaces the job instead of adding a second one.
select cron.schedule('forge-whoop-hourly', '7 * * * *', $job$
  select net.http_post(
    url := 'https://pmrcgctoriuysqfsmnjd.supabase.co/functions/v1/whoop',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-forge-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'forge_cron')),
    body := '{"do":"hourly"}'::jsonb,
    timeout_milliseconds := 60000);
$job$);
