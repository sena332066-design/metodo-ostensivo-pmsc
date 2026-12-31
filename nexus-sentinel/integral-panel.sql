-- Read-only owner panel; never sends the complete document payload to the browser.
create function public.nexus_r82_panel() returns jsonb language sql stable security invoker set search_path='' as $fn$
select case when (select public.mo_is_owner()) then
 jsonb_build_object('sources',(
 select jsonb_agg(jsonb_build_object('source',s.code,'latest',case when l.run_key is null then null else jsonb_build_object('status',l.status,'captured_at',l.captured_at,'changes',jsonb_array_length(l.changes),'error_code',l.error_code) end,
 'valid',case when v.run_key is null then null else jsonb_build_object('captured_at',v.captured_at,'count',(select count(*) from jsonb_object_keys(d.payload::jsonb))) end) order by s.ord)
 from (values ('DC-02',1),('N82-LCP',2),('N82-BOPM',3),('N82-STJ-SUMULAS',4)) s(code,ord)
 left join lateral (select * from public.nexus_r82_checks c where c.source=s.code order by c.captured_at desc limit 1) l on true
 left join lateral (select * from public.nexus_r82_checks c where c.source=s.code and c.status<>'FALHA' order by c.captured_at desc limit 1) v on true
 left join public.nexus_r82_documents d on d.source=v.source and d.hash=v.hash
 )) else null end
$fn$;
revoke all on function public.nexus_r82_panel() from public,anon,authenticated;
grant execute on function public.nexus_r82_panel() to authenticated;
