-- Observacoes de vigilancia: sem duplicar snapshots identicos.
create table public.nexus_juris_checks(
 run_key text primary key check(run_key ~ '^[0-9]{1,20}-[0-9]{1,6}$'),
 started_at timestamptz not null default now(),
 finished_at timestamptz,
 status text not null check(status in ('RUNNING','BASELINE','SEM_ALTERACAO','POSSIVEL_ALTERACAO','FALHA')),
 snapshot_run text references public.nexus_juris_snapshots(run_key),
 error_code text check(error_code in ('COLETA_FALHOU','CAPTURAS_DIVERGENTES','IMPORTACAO_FALHOU')),
 check((status='RUNNING')=(finished_at is null)),
 check((status='FALHA')=(error_code is not null)),
 check((status in ('BASELINE','SEM_ALTERACAO','POSSIVEL_ALTERACAO'))=(snapshot_run is not null))
);
create index nexus_juris_checks_started on public.nexus_juris_checks(started_at desc);
create index nexus_juris_checks_snapshot on public.nexus_juris_checks(snapshot_run);
alter table public.nexus_juris_checks enable row level security;
revoke all on public.nexus_juris_checks from public,anon,authenticated;
grant select on public.nexus_juris_checks to authenticated;
grant select,insert,update on public.nexus_juris_checks to service_role;
create policy nexus_juris_checks_owner on public.nexus_juris_checks for select to authenticated using ((select public.mo_is_owner()));
insert into public.nexus_juris_checks(run_key,started_at,finished_at,status,snapshot_run)
 select run_key,captured_at,completed_at,status,run_key from public.nexus_juris_snapshots where completed_at is not null;
create function public.nexus_juris_check(p_run text,p_action text,p_data jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $fn$
declare c public.nexus_juris_checks%rowtype;s public.nexus_juris_snapshots%rowtype;
begin
 if current_user<>'service_role' then raise exception 'Acesso negado' using errcode='42501';end if;
 if p_run is null or p_run !~ '^[0-9]{1,20}-[0-9]{1,6}$' or p_action is null or p_action not in ('start','compare','success','failure') or jsonb_typeof(p_data) is distinct from 'object' then raise exception 'Entrada inválida';end if;
 perform pg_advisory_xact_lock(hashtextextended('nexus-juris-stj',0));
 select * into c from public.nexus_juris_checks where run_key=p_run;
 if p_action='start' then
  insert into public.nexus_juris_checks(run_key,status) values(p_run,'RUNNING') on conflict do nothing;
  select * into c from public.nexus_juris_checks where run_key=p_run;
  return jsonb_build_object('status',c.status);
 end if;
 if c.run_key is null then raise exception 'Tentativa ausente';end if;
 if c.status<>'RUNNING' then return jsonb_build_object('status',c.status,'replay',true);end if;
 if p_action='failure' then
  if coalesce(p_data->>'code','') not in ('COLETA_FALHOU','CAPTURAS_DIVERGENTES','IMPORTACAO_FALHOU') then raise exception 'Falha inválida';end if;
  -- Finalizacao registrada tem precedencia sobre falha de transporte.
  select * into s from public.nexus_juris_snapshots where run_key=p_run and completed_at is not null;
  if s.run_key is not null then
   update public.nexus_juris_checks set status=s.status,snapshot_run=s.run_key,finished_at=now() where run_key=p_run;
   return jsonb_build_object('status',s.status);
  end if;
  update public.nexus_juris_checks set status='FALHA',error_code=p_data->>'code',finished_at=now() where run_key=p_run;
  return jsonb_build_object('status','FALHA');
 end if;
 if c.started_at<now()-interval '20 minutes' then raise exception 'Tentativa expirada';end if;
 if p_action='compare' then
  if coalesce(p_data->>'manifest','') !~ '^[0-9a-f]{64}$' or (p_data->>'groups')::int is null or (p_data->>'rows')::int is null then raise exception 'Manifesto inválido';end if;
  select * into s from public.nexus_juris_snapshots where completed_at is not null order by captured_at desc limit 1;
  if s.run_key is not null and s.manifest=p_data->>'manifest' and s.expected_groups=(p_data->>'groups')::int and s.expected_rows=(p_data->>'rows')::int then
   update public.nexus_juris_checks set status='SEM_ALTERACAO',snapshot_run=s.run_key,finished_at=now() where run_key=p_run;
   return jsonb_build_object('status','SEM_ALTERACAO','groups',s.expected_groups,'rows',s.expected_rows);
  end if;
  return jsonb_build_object('status','IMPORTAR');
 end if;
 select * into strict s from public.nexus_juris_snapshots where run_key=p_run and completed_at is not null;
 update public.nexus_juris_checks set status=s.status,snapshot_run=s.run_key,finished_at=now() where run_key=p_run;
 return jsonb_build_object('status',s.status);
end $fn$;
revoke all on function public.nexus_juris_check(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.nexus_juris_check(text,text,jsonb) to service_role;
create function public.nexus_juris_painel() returns jsonb language sql stable security invoker set search_path='' as $fn$
 with latest as (select * from public.nexus_juris_checks order by started_at desc,run_key desc limit 1),
 valid as (select * from public.nexus_juris_checks where status in ('BASELINE','SEM_ALTERACAO','POSSIVEL_ALTERACAO') order by finished_at desc limit 1),
 snap as (select s.* from public.nexus_juris_snapshots s join valid v on v.snapshot_run=s.run_key),
 recent as (
 select c.run_key,c.precedent_key,c.change_kind,c.candidate_ids,s.completed_at,
 left(coalesce(a.payload::jsonb->0->>'numeroPrecedente',b.payload::jsonb->0->>'numeroPrecedente',''),80) as numero,
 left(coalesce(b.payload::jsonb->0->>'tipoPrecedente',a.payload::jsonb->0->>'tipoPrecedente',''),100) as tipo,
 left(coalesce(a.payload::jsonb->0->>'teseFirmada',''),700) as antes,
 left(coalesce(b.payload::jsonb->0->>'teseFirmada',''),700) as depois
 from public.nexus_juris_changes c join public.nexus_juris_snapshots s on s.run_key=c.run_key
 left join public.nexus_juris_groups a on a.run_key=s.previous_run and a.precedent_key=c.precedent_key
 left join public.nexus_juris_groups b on b.run_key=c.run_key and b.precedent_key=c.precedent_key
 order by s.completed_at desc,c.precedent_key limit 10)
 select case when not (select public.mo_is_owner()) then null else jsonb_build_object(
 'latest',(select to_jsonb(latest) from latest),
 'valid',(select to_jsonb(valid) from valid),
 'groups',(select expected_groups from snap),
 'rows',(select expected_rows from snap),
 'mapped',(select count(*) from public.nexus_juris_groups g join snap using(run_key) where cardinality(g.candidate_ids)>0),
 'changes_total',(select count(*) from public.nexus_juris_changes),
 'changes',coalesce((select jsonb_agg(to_jsonb(recent) order by completed_at desc,precedent_key) from recent),'[]'::jsonb)) end
$fn$;
revoke all on function public.nexus_juris_painel() from public,anon;
grant execute on function public.nexus_juris_painel() to authenticated;
