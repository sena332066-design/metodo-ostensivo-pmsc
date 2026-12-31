begin;
-- Owner-only metadata; no raw document payload returned.
create function public.nexus_r82_impact() returns jsonb
language sql stable security invoker set search_path='' as $fn$
with permitted as (select public.mo_is_owner() as ok),
latest as materialized (
 select distinct on (c.source) c.source,c.run_key,c.status,c.captured_at,c.hash,c.error_code
 from public.nexus_r82_checks c where (select ok from permitted) order by c.source,c.captured_at desc
),
valid as materialized (
 select distinct on (c.source) c.source,c.captured_at,c.hash,d.payload::jsonb as payload
 from public.nexus_r82_checks c join public.nexus_r82_documents d using(source,hash)
 where c.status<>'FALHA' and (select ok from permitted) order by c.source,c.captured_at desc
),
records as (
 select v.source,x.key,encode(sha256(convert_to(x.value::text,'UTF8')),'hex') fingerprint,
 case when v.source='N82-STJ-SUMULAS' then substring(x.value->>'text' from '^(DIREITO [A-ZÁÉÍÓÚÂÊÔÃÕÇ ]{1,55}) - ') end branch,
 case when v.source='N82-STJ-SUMULAS' then x.value->>'status' end mark
 from valid v cross join lateral jsonb_each(v.payload)x
),
diffs as materialized (
 select c.source,c.run_key,c.captured_at,c.hash,c.previous_hash,x.value->>'key' key,x.value->>'kind' kind
 from public.nexus_r82_checks c cross join lateral jsonb_array_elements(c.changes)x
 where c.status='POSSIVEL_ALTERACAO' and (select ok from permitted)
),
recent as materialized (select * from diffs order by captured_at desc,source,run_key,key limit 100),
details as (
 select c.source,c.run_key,c.captured_at,c.key,c.kind,
 case when b.payload::jsonb ? c.key then encode(sha256(convert_to((b.payload::jsonb->c.key)::text,'UTF8')),'hex') end before_fp,
 case when a.payload::jsonb ? c.key then encode(sha256(convert_to((a.payload::jsonb->c.key)::text,'UTF8')),'hex') end after_fp,
 case when c.source='N82-STJ-SUMULAS' then substring(b.payload::jsonb->c.key->>'text' from '^(DIREITO [A-ZÁÉÍÓÚÂÊÔÃÕÇ ]{1,55}) - ') end before_branch,
 case when c.source='N82-STJ-SUMULAS' then substring(a.payload::jsonb->c.key->>'text' from '^(DIREITO [A-ZÁÉÍÓÚÂÊÔÃÕÇ ]{1,55}) - ') end after_branch,
 case when c.source='N82-STJ-SUMULAS' then b.payload::jsonb->c.key->>'status' end before_mark,
 case when c.source='N82-STJ-SUMULAS' then a.payload::jsonb->c.key->>'status' end after_mark
 from recent c left join public.nexus_r82_documents b on b.source=c.source and b.hash=c.previous_hash
 left join public.nexus_r82_documents a on a.source=c.source and a.hash=c.hash
)
select case when (select ok from permitted) then jsonb_build_object(
 'sources',(select jsonb_agg(jsonb_build_object('source',s.code,'latest',to_jsonb(l),'valid',case when v.hash is null then null else jsonb_build_object('captured_at',v.captured_at,'hash',v.hash) end) order by s.code)
 from (values ('DC-02'),('N82-BOPM'),('N82-LCP'),('N82-STJ-SUMULAS')) s(code) left join latest l on l.source=s.code left join valid v on v.source=s.code),
 'records',coalesce((select jsonb_agg(to_jsonb(r) order by r.source,r.key) from records r),'[]'::jsonb),
 'events',coalesce((select jsonb_agg(to_jsonb(d) order by d.captured_at desc,d.source,d.run_key,d.key) from details d),'[]'::jsonb),
 'event_total',(select count(*) from diffs),
 'scope','R82_FOUR_SOURCES_READ_ONLY'
 ) else null end
$fn$;
revoke all on function public.nexus_r82_impact() from public,anon,authenticated;
grant execute on function public.nexus_r82_impact() to authenticated;

select set_config('request.jwt.claim.sub',(select user_id::text from public.mo_owner limit 1),true);
set local role authenticated;
do $a$ declare j jsonb;begin j:=public.nexus_r82_impact();if jsonb_array_length(j->'records')<>913 or jsonb_array_length(j->'sources')<>4 or (j->>'event_total')::int<>0 or exists(select 1 from jsonb_array_elements(j->'records')x where x->>'source'='N82-STJ-SUMULAS' and x->>'branch' is null) then raise exception 'baseline';end if;end $a$;
reset role;
set local role service_role;
do $fixture$ declare v text;h text;t timestamptz:=now()-interval '1 minute';r jsonb; begin
select jsonb_set(payload::jsonb,'{ART:22,versions}',(payload::jsonb#>'{ART:22,versions}')||jsonb_build_array('FICTICIO TESTE TECNICO'))::text into v from public.nexus_r82_documents where source='DC-02';
h:=encode(sha256(convert_to(v,'UTF8')),'hex');
r:=public.nexus_r82_record('DC-02','999999991-1',t,v,h,null);if r->>'status'<>'POSSIVEL_ALTERACAO' or r->>'changes'<>'1' then raise exception 'CE change';end if;
r:=public.nexus_r82_record('DC-02','999999992-1',t+interval '1 second',v,h,null);if r->>'status'<>'SEM_ALTERACAO' then raise exception 'CE unchanged';end if;
r:=public.nexus_r82_record('DC-02','999999993-1',t+interval '2 seconds',null,null,'COLETA_FALHOU');if r->>'status'<>'FALHA' then raise exception 'CE failure';end if;
select jsonb_set(payload::jsonb,'{630,status}','"CANCELADA_EXPLICITA"'::jsonb)::text into v from public.nexus_r82_documents where source='N82-STJ-SUMULAS';h:=encode(sha256(convert_to(v,'UTF8')),'hex');r:=public.nexus_r82_record('N82-STJ-SUMULAS','999999991-1',t,v,h,null);if r->>'status'<>'POSSIVEL_ALTERACAO' then raise exception 'STJ fixture';end if;
end $fixture$;
reset role;
set local role authenticated;
do $a$ declare j jsonb;begin j:=public.nexus_r82_impact();if jsonb_array_length(j->'records')<>913 or (j->>'event_total')::int<>2 or not exists(select 1 from jsonb_array_elements(j->'events')x where x->>'key'='ART:22' and x->>'before_fp'<>x->>'after_fp') or not exists(select 1 from jsonb_array_elements(j->'events')x where x->>'key'='630' and x->>'kind'='CANCELAMENTO_INDICADO_REVISAR' and x->>'before_mark'='SEM_MARCA_CANCELAMENTO' and x->>'after_mark'='CANCELADA_EXPLICITA') or not exists(select 1 from jsonb_array_elements(j->'sources')x where x->>'source'='DC-02' and x#>>'{latest,status}'='FALHA' and x#>>'{valid,hash}' is not null) or j::text like '%FICTICIO TESTE TECNICO%' then raise exception 'event metadata';end if;end $a$;
reset role;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
set local role authenticated;
do $a$ begin if public.nexus_r82_impact() is not null then raise exception 'foreign';end if;end $a$;
reset role;do $a$ begin if has_function_privilege('anon','public.nexus_r82_impact()','execute') then raise exception 'anon';end if;end $a$;
select 'R82_IMPACT_EVENTS_DRY_PASS' status;rollback;