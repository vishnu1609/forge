-- FORGE private database. Run once in Supabase: SQL Editor > New query > paste > Run.
-- Safe to run again. It only adds things; it never deletes data.

-- Every log, plan, report and prescription is one row that only its owner can see.
create table if not exists public.forge_records (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  id         text        not null,
  kind       text        not null,
  data       jsonb,
  deleted    boolean     not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists forge_records_updated on public.forge_records (user_id, updated_at);

-- The server sets the time, so a phone with a wrong clock cannot confuse sync.
create or replace function public.forge_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := pg_catalog.clock_timestamp();
  return new;
end $$;
drop trigger if exists forge_touch on public.forge_records;
create trigger forge_touch before insert or update on public.forge_records
  for each row execute function public.forge_touch();

alter table public.forge_records enable row level security;
revoke all on public.forge_records from anon;
grant select, insert, update, delete on public.forge_records to authenticated;
drop policy if exists "own records" on public.forge_records;
create policy "own records" on public.forge_records for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Photos and PDFs. The bucket is private and each person has their own folder.
insert into storage.buckets (id, name, public, file_size_limit)
  values ('forge-health', 'forge-health', false, 26214400)
  on conflict (id) do update set public = false;
drop policy if exists "own files" on storage.objects;
create policy "own files" on storage.objects for all to authenticated
  using (bucket_id = 'forge-health' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'forge-health' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- WHOOP sign-in tokens. No policy on purpose: only the "whoop" server function can read them, never the app.
create table if not exists public.forge_whoop (
  user_id    uuid        primary key references auth.users (id) on delete cascade,
  state      text,
  state_at   timestamptz,
  redirect   text,
  access     text,
  refresh    text,
  expires_at timestamptz
);
alter table public.forge_whoop enable row level security;
revoke all on public.forge_whoop from anon, authenticated;
grant select, insert, update, delete on public.forge_whoop to service_role;

-- WHOOP history: every recovery, cycle, sleep and workout. The server function writes it, only its owner can read it.
create table if not exists public.forge_whoop_data (
  user_id uuid        not null references auth.users (id) on delete cascade,
  kind    text        not null,
  id      text        not null,
  at      timestamptz,
  data    jsonb       not null,
  primary key (user_id, kind, id)
);
create index if not exists forge_whoop_data_at on public.forge_whoop_data (user_id, kind, at desc);
alter table public.forge_whoop_data enable row level security;
revoke all on public.forge_whoop_data from anon, authenticated;
grant select on public.forge_whoop_data to authenticated;
grant select, insert, update, delete on public.forge_whoop_data to service_role;
drop policy if exists "own whoop" on public.forge_whoop_data;
create policy "own whoop" on public.forge_whoop_data for select to authenticated using (user_id = (select auth.uid()));

-- The first version of FORGE used two tables with no login. Close them to anyone who is not signed in.
do $$
declare t text;
begin
  foreach t in array array['body_logs', 'workout_logs'] loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
      execute format('revoke all on public.%I from anon', t);
      execute format('grant select on public.%I to authenticated', t);
      execute format('drop policy if exists "read old logs" on public.%I', t);
      execute format('create policy "read old logs" on public.%I for select to authenticated using (true)', t);
    end if;
  end loop;
end $$;
