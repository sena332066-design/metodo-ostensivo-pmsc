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
