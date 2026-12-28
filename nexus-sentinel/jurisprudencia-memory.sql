-- NEXUS Integral: staging de precedentes STJ. Sem alteracoes em fontes legadas.
create table public.nexus_juris_snapshots(
 run_key text primary key check(run_key ~ '^[0-9]{1,20}-[0-9]{1,6}$'),
 source text not null check(source='JU-STJ-02'),
 captured_at timestamptz not null,
 expected_groups integer not null check(expected_groups between 2403 and 20000),
 expected_rows integer not null check(expected_rows between 2447 and 50000),
 manifest text not null check(manifest ~ '^[0-9a-f]{64}$'),
 status text not null default 'STAGING' check(status in ('STAGING','BASELINE','SEM_ALTERACAO','POSSIVEL_ALTERACAO')),
 previous_run text references public.nexus_juris_snapshots(run_key),
 completed_at timestamptz,
 created_at timestamptz not null default now()
);
create table public.nexus_juris_groups(
 run_key text not null references public.nexus_juris_snapshots(run_key),
 precedent_key text not null check(precedent_key ~ '^[0-9]{1,20}$'),
 payload text not null check(octet_length(payload) between 2 and 500000),
 payload_hash text not null check(payload_hash ~ '^[0-9a-f]{64}$'),
 row_count integer not null check(row_count between 1 and 100),
 candidate_ids text[] not null,
 primary key(run_key,precedent_key)
);
create table public.nexus_juris_changes(
 run_key text not null references public.nexus_juris_snapshots(run_key),
 precedent_key text not null,
 change_kind text not null check(change_kind in ('INCLUIDO','REMOVIDO_DA_FONTE','ALTERADO')),
 old_hash text,
 new_hash text,
 candidate_ids text[] not null,
 primary key(run_key,precedent_key)
);
create index nexus_juris_snapshots_previous_idx on public.nexus_juris_snapshots(previous_run);
create index nexus_juris_snapshots_latest_idx on public.nexus_juris_snapshots(captured_at desc) where completed_at is not null;
alter table public.nexus_juris_snapshots enable row level security;
alter table public.nexus_juris_groups enable row level security;
alter table public.nexus_juris_changes enable row level security;
revoke all on public.nexus_juris_snapshots,public.nexus_juris_groups,public.nexus_juris_changes from public,anon,authenticated;
grant select,insert,update on public.nexus_juris_snapshots to service_role;
grant select,insert on public.nexus_juris_groups,public.nexus_juris_changes to service_role;
grant select on public.nexus_juris_snapshots,public.nexus_juris_groups,public.nexus_juris_changes to authenticated;
create policy nexus_juris_owner_snapshots on public.nexus_juris_snapshots for select to authenticated using ((select public.mo_is_owner()) and completed_at is not null);
create policy nexus_juris_owner_groups on public.nexus_juris_groups for select to authenticated using ((select public.mo_is_owner()) and exists(select 1 from public.nexus_juris_snapshots s where s.run_key=nexus_juris_groups.run_key and s.completed_at is not null));
create policy nexus_juris_owner_changes on public.nexus_juris_changes for select to authenticated using ((select public.mo_is_owner()) and exists(select 1 from public.nexus_juris_snapshots s where s.run_key=nexus_juris_changes.run_key and s.completed_at is not null));
create function public.nexus_juris_candidates(p_rows jsonb) returns text[] language sql stable security invoker set search_path='' as $fn$
 with refs as (
 select regexp_replace(string_agg(coalesce(r->>'referenciaLegislativa',''),E'\n'),'\.','','g') as txt from jsonb_array_elements(p_rows) r
 ), rules(cod,pattern) as (values
('LE-01',$rx$\mLEI\M[^0-9]{0,16}0*11343\M$rx$),
('LE-02',$rx$\mLEI\M[^0-9]{0,16}0*11340\M$rx$),
('LE-03',$rx$\mLEI\M[^0-9]{0,16}0*10826\M$rx$),
('LE-04',$rx$\mLEI\M[^0-9]{0,16}0*13869\M$rx$),
('LE-05',$rx$\mLEI\M[^0-9]{0,16}0*8072\M$rx$),
('LE-06',$rx$\mLEI\M[^0-9]{0,16}0*9455\M$rx$),
('LE-07',$rx$\mLEI\M[^0-9]{0,16}0*12850\M$rx$),
('LE-08',$rx$\mLEI\M[^0-9]{0,16}0*10741\M$rx$),
('LE-09',$rx$\mLEI\M[^0-9]{0,16}0*8069\M$rx$),
('LE-10',$rx$\mLEI\M[^0-9]{0,16}0*12037\M$rx$),
('LE-11',$rx$\mLEI\M[^0-9]{0,16}0*7716\M$rx$),
('DP-02',$rx$\mLEI\M[^0-9]{0,16}0*9605\M$rx$),
('PP-02',$rx$\mLEI\M[^0-9]{0,16}0*9099\M$rx$),
('PP-03',$rx$\mLEI\M[^0-9]{0,16}0*9296\M$rx$),
('PP-04',$rx$\mLEI\M[^0-9]{0,16}0*7960\M$rx$),
('TR-01',$rx$\mLEI\M[^0-9]{0,16}0*9503\M$rx$),
('IN-01',$rx$\mLEI\M[^0-9]{0,16}0*13709\M$rx$),
('LI-03',$rx$\mLEI\M[^0-9]{0,16}0*14751\M$rx$),
('DP-01',$rx$(\mDEL\M|\mDECRETO[ -]LEI\M)[^0-9]{0,16}0*2848\M|\mCÓDIGO PENAL\M(?![[:space:]]+MILITAR)$rx$),
('PP-01',$rx$(\mDEL\M|\mDECRETO[ -]LEI\M)[^0-9]{0,16}0*3689\M|\mCÓDIGO DE PROCESSO PENAL\M$rx$),
('PM-01',$rx$(\mDEL\M|\mDECRETO[ -]LEI\M)[^0-9]{0,16}0*1001\M|\mCÓDIGO PENAL MILITAR\M$rx$),
('DC-01',$rx$\mCF-?1988\M|\mCF/88\M|\mCONSTITUIÇÃO FEDERAL\M|\mCONSTITUIÇÃO DA REPÚBLICA FEDERATIVA DO BRASIL\M$rx$)
 ), matched as (select distinct cod from rules cross join refs where txt ~* pattern),
 ids as (select unnest(n.assuntos) id from public.nexus_normas n join matched m on m.cod=n.cod
 union select '#123' where exists(select 1 from matched where cod like 'PP-%')
 union select '#165' where exists(select 1 from matched where cod like 'DP-%'))
 select coalesce(array_agg(distinct id order by id),array[]::text[]) from ids
$fn$;
revoke all on function public.nexus_juris_candidates(jsonb) from public,anon,authenticated;
grant execute on function public.nexus_juris_candidates(jsonb) to service_role;
create function public.nexus_juris_ingest(p_run text,p_action text,p_data jsonb) returns jsonb language plpgsql security invoker set search_path='' as $fn$
declare s public.nexus_juris_snapshots%rowtype; old_run text; v_count int; v_rows int; v_hash text; v_delta int; item jsonb; v_key text; v_payload text; v_doc jsonb; v_existing text; v_now timestamptz; v_expected_keys text[]:=array['sequencialPrecedente','tipoPrecedente','numeroPrecedente','dataPrimeiraAfetacao','dataJulgamento','dataPublicacaoAcordao','situacao','informacoesComplementares','questaoSubmetidaAJulgamento','teseFirmada','anotacoesNUGEPNAC','delimitacaoJulgado','entendimentoAnterior','referenciaLegislativa','referenciaSumular','sumulaOriginada','audienciaPublica','dataAudienciaPublica','orgaoJulgador','Assuntos','numeroRepercussaoGeralSTF','descricaoRepercussaoGeral'];
begin
 if current_user<>'service_role' then raise exception 'Acesso negado' using errcode='42501';end if;
 if p_run is null or p_run !~ '^[0-9]{1,20}-[0-9]{1,6}$' or p_action not in ('begin','chunk','finish') or p_data is null then raise exception 'Identidade';end if;
 perform pg_advisory_xact_lock(hashtextextended('nexus-juris-stj',0));
 select * into s from public.nexus_juris_snapshots where run_key=p_run;
 if p_action='begin' then
  v_now:=(p_data->>'captured_at')::timestamptz;
  if v_now is null or v_now>now()+interval '5 minutes' or v_now<now()-interval '2 hours' then raise exception 'Data invalida';end if;
  if s.run_key is null then
   insert into public.nexus_juris_snapshots(run_key,source,captured_at,expected_groups,expected_rows,manifest) values(p_run,'JU-STJ-02',v_now,(p_data->>'groups')::int,(p_data->>'rows')::int,p_data->>'manifest');
  elsif (s.captured_at,s.expected_groups,s.expected_rows,s.manifest) is distinct from (v_now,(p_data->>'groups')::int,(p_data->>'rows')::int,p_data->>'manifest') then raise exception 'Reenvio divergente';end if;
  return jsonb_build_object('status',coalesce(s.status,'STAGING'));
 end if;
 if s.run_key is null then raise exception 'Captura ausente';end if;
 if p_action='chunk' then
  if s.status<>'STAGING' then raise exception 'Captura encerrada';end if;
  if jsonb_typeof(p_data) is distinct from 'array' or jsonb_array_length(p_data) not between 1 and 80 or octet_length(p_data::text)>1900000 then raise exception 'Lote invalido';end if;
  for item in select value from jsonb_array_elements(p_data) loop
   v_key:=item->>'key';v_payload:=item->>'payload';
   if v_key is null or v_key !~ '^[0-9]{1,20}$' or v_payload is null or octet_length(v_payload)>500000 then raise exception 'Grupo invalido';end if;
   v_doc:=v_payload::jsonb;
   if jsonb_typeof(v_doc) is distinct from 'array' or jsonb_array_length(v_doc) not between 1 and 100 then raise exception 'Grupo invalido';end if;
   if exists(select 1 from jsonb_array_elements(v_doc) r where jsonb_typeof(r)<>'object' or not(r ?& v_expected_keys) or (select count(*) from jsonb_object_keys(r))<>22 or r->>'sequencialPrecedente' is distinct from v_key or exists(select 1 from jsonb_each(r) f where jsonb_typeof(f.value)<>'string')) then raise exception 'Campos divergentes';end if;
   v_hash:=encode(sha256(convert_to(v_payload,'UTF8')),'hex');
   select payload_hash into v_existing from public.nexus_juris_groups where run_key=p_run and precedent_key=v_key;
   if found then if v_existing<>v_hash then raise exception 'Grupo repetido divergente';end if;
   else insert into public.nexus_juris_groups(run_key,precedent_key,payload,payload_hash,row_count,candidate_ids) values(p_run,v_key,v_payload,v_hash,jsonb_array_length(v_doc),public.nexus_juris_candidates(v_doc));end if;
  end loop;
  select count(*) into v_count from public.nexus_juris_groups where run_key=p_run;
  if v_count>s.expected_groups then raise exception 'Excesso de grupos';end if;
  return jsonb_build_object('status','STAGING','groups',v_count);
 end if;
 if s.status<>'STAGING' then return jsonb_build_object('status',s.status,'groups',s.expected_groups,'rows',s.expected_rows,'replay',true);end if;
 select count(*),coalesce(sum(row_count),0),encode(sha256(convert_to(coalesce(string_agg(precedent_key||':'||payload_hash,E'\n' order by precedent_key collate "C"),''),'UTF8')),'hex') into v_count,v_rows,v_hash from public.nexus_juris_groups where run_key=p_run;
 if (v_count,v_rows,v_hash) is distinct from (s.expected_groups,s.expected_rows,s.manifest) then raise exception 'Captura incompleta ou manifesto divergente';end if;
 select run_key into old_run from public.nexus_juris_snapshots where completed_at is not null order by captured_at desc limit 1;
 if old_run is not null and exists(select 1 from public.nexus_juris_snapshots where run_key=old_run and captured_at>=s.captured_at) then raise exception 'Captura fora de ordem';end if;
 if old_run is not null then
  insert into public.nexus_juris_changes(run_key,precedent_key,change_kind,old_hash,new_hash,candidate_ids)
  select p_run,coalesce(a.precedent_key,b.precedent_key),case when a.precedent_key is null then 'INCLUIDO' when b.precedent_key is null then 'REMOVIDO_DA_FONTE' else 'ALTERADO' end,a.payload_hash,b.payload_hash,array(select distinct i from unnest(coalesce(a.candidate_ids,array[]::text[])||coalesce(b.candidate_ids,array[]::text[])) i order by i)
  from (select * from public.nexus_juris_groups where run_key=old_run) a full join (select * from public.nexus_juris_groups where run_key=p_run) b using(precedent_key)
  where a.payload_hash is distinct from b.payload_hash;
 end if;
 get diagnostics v_delta=row_count;
 if old_run is null then v_delta:=0;end if;
 update public.nexus_juris_snapshots set status=case when old_run is null then 'BASELINE' when v_delta=0 then 'SEM_ALTERACAO' else 'POSSIVEL_ALTERACAO' end,previous_run=old_run,completed_at=now() where run_key=p_run returning * into s;
 return jsonb_build_object('status',s.status,'groups',v_count,'rows',v_rows,'changes',v_delta,'replay',false);
end
$fn$;
revoke all on function public.nexus_juris_ingest(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.nexus_juris_ingest(text,text,jsonb) to service_role;
