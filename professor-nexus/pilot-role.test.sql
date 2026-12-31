-- Disposable database ONLY. Dedicated trusted application role, no superuser/BYPASSRLS, no cross-schema access.
create role pn_pilot login password 'pn_pilot_fixture' nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
grant usage on schema professor_nexus to pn_pilot;
grant select,update on professor_nexus.settings,professor_nexus.members to pn_pilot;
grant select on professor_nexus.rubrics to pn_pilot;
grant select,insert,update on professor_nexus.jobs to pn_pilot;
grant select,insert,delete on professor_nexus.private_images to pn_pilot;
do $$declare t text;begin foreach t in array array['settings','members','rubrics','jobs','private_images'] loop execute format('create policy pn_pilot_trusted on professor_nexus.%I to pn_pilot using (true) with check (true)',t);end loop;end$$;
grant execute on function professor_nexus.week_start(timestamptz),professor_nexus.reserve(uuid,uuid,text,text,integer,bigint),professor_nexus.claim(uuid,uuid),professor_nexus.finish(uuid,uuid,text,bigint,jsonb),professor_nexus.history(uuid),professor_nexus.quota(uuid),professor_nexus.image_put(uuid,uuid,bytea,text),professor_nexus.image_read(uuid,uuid),professor_nexus.image_purge(uuid,uuid),professor_nexus.erase_report(uuid,uuid) to pn_pilot;
-- Minimal dummy auth table to test SQL driver session read, not a real Supabase Auth test.
create schema auth;
create table auth.sessions(id uuid primary key,user_id uuid not null,not_after timestamptz);
grant usage on schema auth to pn_pilot;
grant select(id,user_id,not_after) on auth.sessions to pn_pilot;
create table public.pn_unrelated_secret(value text);
insert into public.pn_unrelated_secret values('fixture');
revoke all on public.pn_unrelated_secret from public,pn_pilot;
