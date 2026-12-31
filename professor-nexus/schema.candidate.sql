-- Candidate only. Apply to disposable PostgreSQL, not the MO production project.
-- Trusted backend must validate permanent authenticated identity; actor never comes from client JSON.
begin;
create schema professor_nexus;
revoke all on schema professor_nexus from public, anon, authenticated;
grant usage on schema professor_nexus to service_role;
create table professor_nexus.members(
 actor uuid primary key, role text not null check(role in ('student','admin')), enabled boolean not null default false
);
create table professor_nexus.sources(
 id text primary key, sha256 text not null check(sha256~'^[a-f0-9]{64}$'), locator text not null, approved boolean not null default false
);
create table professor_nexus.rubrics(
 id text not null, version integer not null check(version>0), definition jsonb not null check(jsonb_typeof(definition)='object'),
 approved boolean not null default false, primary key(id,version)
);
create table professor_nexus.settings(
 singleton boolean primary key default true check(singleton), accepting boolean not null default false,
 budget_microusd bigint not null default 0 check(budget_microusd>=0),
 spent_microusd bigint not null default 0 check(spent_microusd>=0)
);
insert into professor_nexus.settings default values;
create table professor_nexus.jobs(
 id uuid primary key default gen_random_uuid(), actor uuid not null references professor_nexus.members(actor),
 request_key uuid not null, fingerprint text not null check(fingerprint~'^[a-f0-9]{64}$'),
 rubric_id text not null, rubric_version integer not null,
 week_start date not null, created_at timestamptz not null default clock_timestamp(),
 status text not null default 'reserved' check(status in ('reserved','running','completed','failed','cancelled','reconcile')),
 reserved_microusd bigint not null check(reserved_microusd>0),
 actual_microusd bigint check(actual_microusd>=0), report jsonb,
 foreign key(rubric_id,rubric_version) references professor_nexus.rubrics(id,version),
 unique(actor,request_key),
 check((status='completed')=(report is not null)),
 check((status in ('completed','failed','cancelled'))=(actual_microusd is not null))
);
create unique index pn_active_fingerprint on professor_nexus.jobs(actor,fingerprint) where status in ('reserved','running','completed','reconcile');
create unique index pn_one_inflight on professor_nexus.jobs(actor) where status in ('reserved','running','reconcile');
create index pn_week on professor_nexus.jobs(actor,week_start,status);
-- No exposed client tables, policies or direct client writes. Service role is the trusted server only.
do $$declare r record;begin for r in select tablename from pg_tables where schemaname='professor_nexus' loop execute format('alter table professor_nexus.%I enable row level security',r.tablename);end loop;end$$;
revoke all on all tables in schema professor_nexus from public, anon, authenticated, service_role;
grant select,insert,update on all tables in schema professor_nexus to service_role;
-- Week computed on server using local calendar, Monday 00:00. No client date accepted.
create function professor_nexus.week_start(p_at timestamptz) returns date language sql stable security invoker set search_path=pg_catalog as $$
 select date_trunc('week',p_at at time zone 'America/Sao_Paulo')::date
$$;
create function professor_nexus.reserve(p_actor uuid,p_key uuid,p_fingerprint text,p_rubric text,p_version integer,p_cap bigint)
returns table(job_id uuid,state text,reused boolean) language plpgsql security invoker set search_path=pg_catalog as $$
declare s professor_nexus.settings%rowtype; m professor_nexus.members%rowtype; j professor_nexus.jobs%rowtype; w date; held numeric;
begin
 if p_actor is null or p_key is null or p_fingerprint is null or p_fingerprint!~'^[a-f0-9]{64}$' or p_cap is null or p_cap<=0 or p_rubric is null or p_version is null or p_version<=0 then raise exception 'INVALID_REQUEST';end if;
 -- Single settings row serializes quota and budget checks with completion.
 select * into strict s from professor_nexus.settings where singleton for update;
 select * into m from professor_nexus.members where actor=p_actor for update;
 if not found or not m.enabled then raise exception 'ACCESS_DENIED';end if;
 select * into j from professor_nexus.jobs where actor=p_actor and request_key=p_key;
 if found then
   if j.fingerprint<>p_fingerprint or j.rubric_id<>p_rubric or j.rubric_version<>p_version then raise exception 'IDEMPOTENCY_CONFLICT';end if;
   return query select j.id,j.status,true;return;
 end if;
 select * into j from professor_nexus.jobs where actor=p_actor and fingerprint=p_fingerprint and status in ('reserved','running','completed','reconcile');
 if found then return query select j.id,j.status,true;return;end if;
 if not s.accepting then raise exception 'PROVIDER_DISABLED';end if;
 if not exists(select 1 from professor_nexus.rubrics where id=p_rubric and version=p_version and approved) then raise exception 'RUBRIC_UNAPPROVED';end if;
 if exists(select 1 from professor_nexus.jobs where actor=p_actor and status in ('reserved','running','reconcile')) then raise exception 'ALREADY_INFLIGHT';end if;
 w:=professor_nexus.week_start(clock_timestamp());
 if m.role='student' and (select count(*) from professor_nexus.jobs where actor=p_actor and week_start=w and status in ('reserved','running','completed','reconcile'))>=3 then raise exception 'WEEKLY_LIMIT';end if;
 select coalesce(sum(reserved_microusd),0) into held from professor_nexus.jobs where status in ('reserved','running','reconcile');
 if s.spent_microusd::numeric+held+p_cap>s.budget_microusd then raise exception 'BUDGET_LIMIT';end if;
 insert into professor_nexus.jobs(actor,request_key,fingerprint,rubric_id,rubric_version,week_start,reserved_microusd)
 values(p_actor,p_key,p_fingerprint,p_rubric,p_version,w,p_cap) returning * into j;
 return query select j.id,j.status,false;
end$$;
-- Claim exactly once, before any future provider call. No automatic retry after ambiguous execution.
create function professor_nexus.claim(p_actor uuid,p_job uuid) returns boolean language plpgsql security invoker set search_path=pg_catalog as $$
declare enabled boolean;begin
 select accepting into strict enabled from professor_nexus.settings where singleton for update;
 if not enabled then raise exception 'PROVIDER_DISABLED';end if;
 update professor_nexus.jobs j set status='running' where j.id=p_job and j.actor=p_actor and j.status='reserved' and exists(select 1 from professor_nexus.members m where m.actor=j.actor and m.enabled) and exists(select 1 from professor_nexus.rubrics r where r.id=j.rubric_id and r.version=j.rubric_version and r.approved);
 return found;
end$$;
-- Only trusted backend can call after deterministic JS audit. No provider-generated score trusted directly.
create function professor_nexus.finish(p_actor uuid,p_job uuid,p_status text,p_actual bigint,p_report jsonb default null) returns text
language plpgsql security invoker set search_path=pg_catalog as $$
declare j professor_nexus.jobs%rowtype;begin
 perform 1 from professor_nexus.settings where singleton for update;
 select * into j from professor_nexus.jobs where id=p_job and actor=p_actor for update;
 if not found then raise exception 'JOB_NOT_FOUND';end if;
 if j.status in ('completed','failed','cancelled') then
   if j.status=p_status and j.actual_microusd=p_actual and j.report is not distinct from p_report then return j.status;end if;raise exception 'FINALIZED';
 end if;
 if p_status='reconcile' and j.status='running' and p_actual is null and p_report is null then
   update professor_nexus.jobs set status='reconcile' where id=p_job;return 'reconcile';
 end if;
 if p_status is null or p_status not in ('completed','failed','cancelled') or p_actual is null or p_actual<0 then raise exception 'INVALID_FINAL';end if;
 if j.status='reserved' and (p_status<>'cancelled' or p_actual<>0) then raise exception 'NOT_CLAIMED';end if;
 if p_status='completed' then
   if p_report is null or jsonb_typeof(p_report)<>'object' or p_report->>'kind' is distinct from 'estimate' or p_report->>'rubricId' is distinct from j.rubric_id or p_report->>'rubricVersion' is distinct from j.rubric_version::text then raise exception 'REPORT_REQUIRED';end if;
 elsif p_report is not null then raise exception 'UNEXPECTED_REPORT';end if;
 update professor_nexus.jobs set status=p_status,actual_microusd=p_actual,report=p_report where id=p_job;
 update professor_nexus.settings set spent_microusd=spent_microusd+p_actual,accepting=accepting and p_actual<=j.reserved_microusd and spent_microusd+p_actual<=budget_microusd where singleton;
 return p_status;
end$$;
create function professor_nexus.history(p_actor uuid) returns table(job_id uuid,created_at timestamptz,report jsonb)
language sql stable security invoker set search_path=pg_catalog as $$
 select j.id,j.created_at,j.report from professor_nexus.jobs j join professor_nexus.members m on m.actor=j.actor and m.enabled where j.actor=p_actor and j.status='completed' order by j.created_at,j.id
$$;
revoke all on all functions in schema professor_nexus from public,anon,authenticated,service_role;
grant execute on all functions in schema professor_nexus to service_role;
commit;
