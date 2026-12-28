-- Reclassificacao derivada da fonte oficial; sem modificar payload ou manifesto.
select pg_advisory_xact_lock(hashtextextended('nexus-juris-stj',0));
create or replace function public.nexus_juris_candidates(p_rows jsonb) returns text[] language sql stable security invoker set search_path='' as $fn$
 with refs as (
 select regexp_replace(string_agg(concat_ws(E'\n',r->>'referenciaLegislativa',r->>'questaoSubmetidaAJulgamento',r->>'teseFirmada'),E'\n'),'\.','','g') as txt from jsonb_array_elements(p_rows) r
 ), rules(cod,pattern) as (values
('LE-01',$rx$\mLEI\M[^0-9]{0,16}0*11343\M|\mLEI DE DROGAS\M|\mLEI DE TÓXICOS\M$rx$),
('LE-02',$rx$\mLEI\M[^0-9]{0,16}0*11340\M|\mMARIA DA PENHA\M$rx$),
('LE-03',$rx$\mLEI\M[^0-9]{0,16}0*10826\M|\mESTATUTO DO DESARMAMENTO\M$rx$),
('LE-04',$rx$\mLEI\M[^0-9]{0,16}0*13869\M|\mLEI DE ABUSO DE AUTORIDADE\M$rx$),
('LE-05',$rx$\mLEI\M[^0-9]{0,16}0*8072\M|\mLEI DOS CRIMES HEDIONDOS\M$rx$),
('LE-06',$rx$\mLEI\M[^0-9]{0,16}0*9455\M|\mLEI DE TORTURA\M$rx$),
('LE-07',$rx$\mLEI\M[^0-9]{0,16}0*12850\M|\mLEI DE ORGANIZAÇÕES CRIMINOSAS\M$rx$),
('LE-08',$rx$\mLEI\M[^0-9]{0,16}0*10741\M|\mESTATUTO (DO IDOSO|DA PESSOA IDOSA)\M$rx$),
('LE-09',$rx$\mLEI\M[^0-9]{0,16}0*8069\M|\mESTATUTO DA CRIANÇA E DO ADOLESCENTE\M|\mECA\M$rx$),
('LE-10',$rx$\mLEI\M[^0-9]{0,16}0*12037\M|\mLEI DE IDENTIFICAÇÃO CRIMINAL\M$rx$),
('LE-11',$rx$\mLEI\M[^0-9]{0,16}0*7716\M|\mLEI (DO RACISMO|CAÓ)\M$rx$),
('DP-02',$rx$\mLEI\M[^0-9]{0,16}0*9605\M$rx$),
('PP-02',$rx$\mLEI\M[^0-9]{0,16}0*9099\M$rx$),
('PP-03',$rx$\mLEI\M[^0-9]{0,16}0*9296\M$rx$),
('PP-04',$rx$\mLEI\M[^0-9]{0,16}0*7960\M$rx$),
('TR-01',$rx$\mLEI\M[^0-9]{0,16}0*9503\M|\mCÓDIGO DE TRÂNSITO BRASILEIRO\M|\mCTB\M$rx$),
('IN-01',$rx$\mLEI\M[^0-9]{0,16}0*13709\M|\mLGPD\M|\mLEI GERAL DE PROTEÇÃO DE DADOS\M$rx$),
('LI-03',$rx$\mLEI\M[^0-9]{0,16}0*14751\M$rx$),
('DP-01',$rx$(\mDEL\M|\mDECRETO[ -]LEI\M)[^0-9]{0,16}0*2848\M|\mCÓDIGO PENAL\M(?![[:space:]]+MILITAR)|\mCP\M$rx$),
('PP-01',$rx$(\mDEL\M|\mDECRETO[ -]LEI\M)[^0-9]{0,16}0*3689\M|\mCÓDIGO DE PROCESSO PENAL\M|\mCPP\M$rx$),
('PM-01',$rx$(\mDEL\M|\mDECRETO[ -]LEI\M)[^0-9]{0,16}0*1001\M|\mCÓDIGO PENAL MILITAR\M|\mCPM\M$rx$),
('DC-01',$rx$\mCF-?1988\M|\mCF/88\M|\mCONSTITUIÇÃO FEDERAL\M|\mCONSTITUIÇÃO DA REPÚBLICA FEDERATIVA DO BRASIL\M$rx$)
 ), matched as (select distinct cod from rules cross join refs where txt ~* pattern),
 ids as (select unnest(n.assuntos) id from public.nexus_normas n join matched m on m.cod=n.cod
 union select '#123' where exists(select 1 from matched where cod like 'PP-%') or exists(select 1 from jsonb_array_elements(p_rows) r where r->>'Assuntos' ~* '\mDIREITO PROCESSUAL PENAL\M')
 union select '#165' where exists(select 1 from matched where cod like 'DP-%') or exists(select 1 from jsonb_array_elements(p_rows) r where r->>'Assuntos' ~* '\mDIREITO PENAL\M'))
 select coalesce(array_agg(distinct id order by id),array[]::text[]) from ids
$fn$;

revoke all on function public.nexus_juris_candidates(jsonb) from public,anon,authenticated;
grant execute on function public.nexus_juris_candidates(jsonb) to service_role;
do $verify$
begin
 if (select count(*) from public.nexus_juris_snapshots)<>1 or not exists(select 1 from public.nexus_juris_snapshots where run_key='52198468218-1' and status='BASELINE' and manifest='99d7fcca16e1120e65a8791aa3a57862a1ff3958c0f2b9f21e0d0592b2baaa2c') then raise exception 'Baseline divergente';end if;
 if (select count(*) from public.nexus_juris_changes)<>0 then raise exception 'Historico ja alterado';end if;
end $verify$;
with m as materialized (select precedent_key,public.nexus_juris_candidates(payload::jsonb) ids from public.nexus_juris_groups where run_key='52198468218-1')
update public.nexus_juris_groups g set candidate_ids=m.ids from m where g.run_key='52198468218-1' and g.precedent_key=m.precedent_key and g.candidate_ids is distinct from m.ids;
do $verify$
begin
 if (select count(*) from public.nexus_juris_groups where run_key='52198468218-1' and cardinality(candidate_ids)>0)<>309 then raise exception 'Cardinalidade divergente';end if;
 if (select count(*) from public.nexus_juris_groups where run_key='52198468218-1' and '#123'=any(candidate_ids))<>104 or (select count(*) from public.nexus_juris_groups where run_key='52198468218-1' and '#165'=any(candidate_ids))<>160 then raise exception 'Classificacao divergente';end if;
end $verify$;
