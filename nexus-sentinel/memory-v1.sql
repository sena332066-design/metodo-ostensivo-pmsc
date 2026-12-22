create table public.nexus_fontes_v1(cod text primary key references public.nexus_normas(cod),url text not null,identity text not null,last_article integer not null,min_articles integer not null,min_chars integer not null,markers text[] not null,mode text not null check(mode in ('daily','reference')),kind text not null check(kind in ('html','pdf')));
alter table public.nexus_fontes_v1 enable row level security;
revoke all on public.nexus_fontes_v1 from public,anon,authenticated,service_role;
grant select on public.nexus_fontes_v1 to authenticated,service_role;
create policy nexus_fontes_v1_owner on public.nexus_fontes_v1 for select to authenticated using ((select public.mo_is_owner()));
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('DC-01','Direito Constitucional','Constituição Federal de 1988','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/consti/1988/constituicao-1988-5-outubro-1988-322142-normaatualizada-pl.html',array['#004','#013','#057','#078','#079','#080','#082','#090','#091','#092','#093','#124','#125','#133','#176','#177','#178','#179']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('DC-02','Direito Constitucional','Constituição do Estado de Santa Catarina','principal','SC','PDF oficial','https://leis.alesc.sc.gov.br/anexo-documento/101',array['#015','#016','#073','#074']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('DP-01','Direito Penal','Código Penal — Decreto-Lei 2.848/1940','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/declei/1940-1949/decreto-lei-2848-7-dezembro-1940-412868-normaatualizada-pe.html',array['#007','#041','#047','#051','#068','#077','#094','#095','#096','#113','#126','#136','#137','#138','#139','#146','#153','#158','#159','#160','#161','#162','#163','#164']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('PP-01','Direito Processual Penal','Código de Processo Penal — Decreto-Lei 3.689/1941','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/declei/1940-1949/decreto-lei-3689-3-outubro-1941-322206-normaatualizada-pe.html',array['#023','#044','#059','#088','#110','#119','#120','#121','#128','#129','#167','#168','#169','#170']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('PM-01','Direito Penal Militar','Código Penal Militar — Decreto-Lei 1.001/1969','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/declei/1960-1969/decreto-lei-1001-21-outubro-1969-376258-normaatualizada-pe.html',array['#005','#027','#029','#030','#056','#070','#071','#072','#083','#084','#089','#116','#117','#118','#142','#143','#144','#145']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('TR-01','Legislação de Trânsito','Código de Trânsito Brasileiro — Lei 9.503/1997','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/lei/1997/lei-9503-23-setembro-1997-372348-normaatualizada-pl.html',array['#014','#032','#033','#034','#035','#101','#102','#103','#104','#105','#106','#107','#108','#109']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('LE-01','Leis Especiais','Lei de Drogas — Lei 11.343/2006','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/lei/2006/lei-11343-23-agosto-2006-545399-normaatualizada-pl.html',array['#006']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('LE-02','Leis Especiais','Lei Maria da Penha — Lei 11.340/2006','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/lei/2006/lei-11340-7-agosto-2006-545133-normaatualizada-pl.html',array['#017']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('LE-03','Leis Especiais','Estatuto do Desarmamento — Lei 10.826/2003','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/lei/2003/lei-10826-22-dezembro-2003-490580-normaatualizada-pl.html',array['#018']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('LE-04','Leis Especiais','Abuso de Autoridade — Lei 13.869/2019','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/lei/2019/lei-13869-5-setembro-2019-789094-normaatualizada-pl.html',array['#019']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('LE-05','Leis Especiais','Crimes Hediondos — Lei 8.072/1990','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/lei/1990/lei-8072-25-julho-1990-372192-normaatualizada-pl.html',array['#028']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('LE-06','Leis Especiais','Tortura — Lei 9.455/1997','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/lei/1997/lei-9455-7-abril-1997-349431-normaatualizada-pl.html',array['#039']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('LE-07','Leis Especiais','Organização Criminosa — Lei 12.850/2013','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/lei/2013/lei-12850-2-agosto-2013-776714-normaatualizada-pl.html',array['#046']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('PP-02','Direito Processual Penal','Juizados Especiais — Lei 9.099/1995','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/lei/1995/lei-9099-26-setembro-1995-348608-normaatualizada-pl.html',array['#049']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('DP-02','Direito Penal','Crimes Ambientais — Lei 9.605/1998','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/lei/1998/lei-9605-12-fevereiro-1998-365397-normaatualizada-pl.html',array['#055']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('PP-03','Direito Processual Penal','Interceptação — Lei 9.296/1996','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/lei/1996/lei-9296-24-julho-1996-349049-normaatualizada-pl.html',array['#069']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('PP-04','Direito Processual Penal','Prisão Temporária — Lei 7.960/1989','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/lei/1989/lei-7960-21-dezembro-1989-365581-normaatualizada-pl.html',array['#087']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('LE-08','Leis Especiais','Estatuto da Pessoa Idosa — Lei 10.741/2003','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/lei/2003/lei-10741-1-outubro-2003-497511-normaatualizada-pl.html',array['#099']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('LE-09','Leis Especiais','ECA — Lei 8.069/1990','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/lei/1990/lei-8069-13-julho-1990-372211-normaatualizada-pl.html',array['#100','#135','#148','#156','#157']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('LE-10','Leis Especiais','Identificação Criminal — Lei 12.037/2009','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/lei/2009/lei-12037-1-outubro-2009-591435-normaatualizada-pl.html',array['#134']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('LE-11','Leis Especiais','Racismo — Lei 7.716/1989','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/lei/1989/lei-7716-5-janeiro-1989-356354-normaatualizada-pl.html',array['#155']::text[]) on conflict(cod) do nothing;
insert into public.nexus_normas(cod,disciplina,titulo,tipo,esfera,fonte_tipo,fonte_url,assuntos) values('IN-01','Informática','LGPD — Lei 13.709/2018','principal','Federal','Câmara','https://www2.camara.leg.br/legin/fed/lei/2018/lei-13709-14-agosto-2018-787077-normaatualizada-pl.html',array['#076']::text[]) on conflict(cod) do nothing;
insert into public.nexus_fontes_v1 values('DC-01','https://www2.camara.leg.br/legin/fed/consti/1988/constituicao-1988-5-outubro-1988-322142-normaatualizada-pl.html','CONSTITUIÇÃO DA REPÚBLICA FEDERATIVA DO BRASIL',250,210,100000,array['ATO DAS DISPOSIÇÕES CONSTITUCIONAIS TRANSITÓRIAS']::text[],'daily','html');
insert into public.nexus_fontes_v1 values('DC-02','https://leis.alesc.sc.gov.br/anexo-documento/101','CONSTITUIÇÃO DO ESTADO DE SANTA CATARINA',109,90,70000,array[]::text[],'reference','pdf');
insert into public.nexus_fontes_v1 values('DP-01','https://www2.camara.leg.br/legin/fed/declei/1940-1949/decreto-lei-2848-7-dezembro-1940-412868-normaatualizada-pe.html','DECRETO-LEI Nº 2.848',361,310,80000,array[]::text[],'daily','html');
insert into public.nexus_fontes_v1 values('PP-01','https://www2.camara.leg.br/legin/fed/declei/1940-1949/decreto-lei-3689-3-outubro-1941-322206-normaatualizada-pe.html','DECRETO-LEI Nº 3.689',811,690,100000,array[]::text[],'daily','html');
insert into public.nexus_fontes_v1 values('PM-01','https://www2.camara.leg.br/legin/fed/declei/1960-1969/decreto-lei-1001-21-outubro-1969-376258-normaatualizada-pe.html','DECRETO-LEI Nº 1.001',410,350,80000,array[]::text[],'daily','html');
insert into public.nexus_fontes_v1 values('TR-01','https://www2.camara.leg.br/legin/fed/lei/1997/lei-9503-23-setembro-1997-372348-normaatualizada-pl.html','LEI Nº 9.503',341,290,80000,array['ANEXO I']::text[],'daily','html');
insert into public.nexus_fontes_v1 values('LE-01','https://www2.camara.leg.br/legin/fed/lei/2006/lei-11343-23-agosto-2006-545399-normaatualizada-pl.html','LEI Nº 11.343',75,65,18000,array[]::text[],'daily','html');
insert into public.nexus_fontes_v1 values('LE-02','https://www2.camara.leg.br/legin/fed/lei/2006/lei-11340-7-agosto-2006-545133-normaatualizada-pl.html','LEI Nº 11.340',46,40,10000,array[]::text[],'daily','html');
insert into public.nexus_fontes_v1 values('LE-03','https://www2.camara.leg.br/legin/fed/lei/2003/lei-10826-22-dezembro-2003-490580-normaatualizada-pl.html','LEI Nº 10.826',37,32,10000,array[]::text[],'daily','html');
insert into public.nexus_fontes_v1 values('LE-04','https://www2.camara.leg.br/legin/fed/lei/2019/lei-13869-5-setembro-2019-789094-normaatualizada-pl.html','LEI Nº 13.869',45,40,8000,array[]::text[],'daily','html');
insert into public.nexus_fontes_v1 values('LE-05','https://www2.camara.leg.br/legin/fed/lei/1990/lei-8072-25-julho-1990-372192-normaatualizada-pl.html','LEI Nº 8.072',13,11,3500,array[]::text[],'daily','html');
insert into public.nexus_fontes_v1 values('LE-06','https://www2.camara.leg.br/legin/fed/lei/1997/lei-9455-7-abril-1997-349431-normaatualizada-pl.html','LEI Nº 9.455',4,4,1200,array[]::text[],'daily','html');
insert into public.nexus_fontes_v1 values('LE-07','https://www2.camara.leg.br/legin/fed/lei/2013/lei-12850-2-agosto-2013-776714-normaatualizada-pl.html','LEI Nº 12.850',27,24,9000,array[]::text[],'daily','html');
insert into public.nexus_fontes_v1 values('PP-02','https://www2.camara.leg.br/legin/fed/lei/1995/lei-9099-26-setembro-1995-348608-normaatualizada-pl.html','LEI Nº 9.099',97,85,18000,array[]::text[],'daily','html');
insert into public.nexus_fontes_v1 values('DP-02','https://www2.camara.leg.br/legin/fed/lei/1998/lei-9605-12-fevereiro-1998-365397-normaatualizada-pl.html','LEI Nº 9.605',82,70,15000,array[]::text[],'daily','html');
insert into public.nexus_fontes_v1 values('PP-03','https://www2.camara.leg.br/legin/fed/lei/1996/lei-9296-24-julho-1996-349049-normaatualizada-pl.html','LEI Nº 9.296',12,10,2500,array[]::text[],'daily','html');
insert into public.nexus_fontes_v1 values('PP-04','https://www2.camara.leg.br/legin/fed/lei/1989/lei-7960-21-dezembro-1989-365581-normaatualizada-pl.html','LEI Nº 7.960',7,6,1500,array[]::text[],'daily','html');
insert into public.nexus_fontes_v1 values('LE-08','https://www2.camara.leg.br/legin/fed/lei/2003/lei-10741-1-outubro-2003-497511-normaatualizada-pl.html','LEI Nº 10.741',118,100,18000,array[]::text[],'daily','html');
insert into public.nexus_fontes_v1 values('LE-09','https://www2.camara.leg.br/legin/fed/lei/1990/lei-8069-13-julho-1990-372211-normaatualizada-pl.html','LEI Nº 8.069',267,230,65000,array[]::text[],'daily','html');
insert into public.nexus_fontes_v1 values('LE-10','https://www2.camara.leg.br/legin/fed/lei/2009/lei-12037-1-outubro-2009-591435-normaatualizada-pl.html','LEI Nº 12.037',10,9,2000,array[]::text[],'daily','html');
insert into public.nexus_fontes_v1 values('LE-11','https://www2.camara.leg.br/legin/fed/lei/1989/lei-7716-5-janeiro-1989-356354-normaatualizada-pl.html','LEI Nº 7.716',22,18,2500,array[]::text[],'daily','html');
insert into public.nexus_fontes_v1 values('IN-01','https://www2.camara.leg.br/legin/fed/lei/2018/lei-13709-14-agosto-2018-787077-normaatualizada-pl.html','LEI Nº 13.709',65,55,15000,array[]::text[],'daily','html');
insert into public.nexus_fontes_v1 values('LI-02','https://www.pm.sc.gov.br/bopm/download?id=908','R-10-112',0,0,20000,array['408/PMSC/2024','122)']::text[],'reference','pdf');
update public.nexus_normas set fonte_url='https://www.pm.sc.gov.br/bopm/download?id=908',link_pendente=false where cod='LI-02';
create view public.nexus_status_geral with(security_invoker=true,security_barrier=true) as
select n.cod,n.titulo,n.tipo,coalesce(f.url,i.fonte_url,n.fonte_url) fonte_url,n.link_pendente,n.assuntos,n.ligada_a,n.disciplina,
 coalesce(f.mode='daily',i.programada,false) programada,coalesce(f.mode,'legacy') modo,
 v.coletado_em ultima_valida,v.hash_atual,a.coletado_em ultima_auto,a.estado estado_auto
from public.nexus_normas n left join public.nexus_fontes_v1 f using(cod)
left join public.nexus_status_institucional i on i.cod=n.cod
left join lateral(select c.coletado_em,c.hash_atual from public.nexus_consultas c where c.cod=n.cod and c.hash_atual is not null order by c.coletado_em desc limit 1)v on true
left join lateral(select c.coletado_em,c.estado from public.nexus_consultas c where c.cod=n.cod and c.chave like '%-AUTO-%' order by c.coletado_em desc limit 1)a on true;
revoke all on public.nexus_status_geral from public,anon,authenticated,service_role;
grant select on public.nexus_status_geral to authenticated;

CREATE OR REPLACE FUNCTION public.nexus_registrar_v1(p_cod text, p_chave text, p_coletado timestamp with time zone, p_fonte text, p_bruto text, p_documento text, p_erro text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 v_spec public.nexus_fontes_v1%rowtype; v_path text; v_identity text; v_last_article int; v_min int; v_annexes text[]; v_tail text; v_fonte text;
 v_doc jsonb; v_ant jsonb; v_hash text; v_old text; v_fp text; v_col text;
 v_last timestamptz; v_state text; v_exists public.nexus_consultas%rowtype;
 v_plain text; v_numbers int[]; v_a text; v_ids jsonb; v_prevlines text[]; v_nextlines text[]; v_pos int;
begin
 select * into v_spec from public.nexus_fontes_v1 where cod=p_cod;
 if not found then raise exception 'Fonte fora do cadastro' using errcode='22023';end if;
 v_fonte:=v_spec.url;v_min:=v_spec.min_chars;v_last_article:=v_spec.last_article;
 if p_chave is null or length(p_chave) not between 1 and 160 or p_coletado is null or p_coletado>clock_timestamp()+interval '5 minutes' or p_fonte is distinct from v_fonte then
  raise exception 'Identidade, fonte ou data inválida' using errcode='22023';
 end if;
 if not exists(select 1 from public.nexus_normas where cod=p_cod and tipo in ('principal','ligada')) then raise exception 'Catálogo inválido' using errcode='22023'; end if;
 if p_documento is null then
  if p_bruto is not null or p_erro is null or length(btrim(p_erro)) not between 1 and 1000 then raise exception 'Falha inválida' using errcode='22023'; end if;
 else
  if p_erro is not null or p_bruto is null or p_bruto !~ '^[0-9a-f]{64}$' or octet_length(p_documento)>1900000 or length(p_documento)<v_min then raise exception 'Captura inválida' using errcode='22023'; end if;
  v_plain:=replace(replace(p_documento,'[TACHADO]',''),'[/TACHADO]','');
  if strpos(lower(regexp_replace(left(v_plain,18000),'\s+',' ','g')),lower(v_spec.identity))=0 or strpos(v_plain,chr(65533))>0 then raise exception 'Identidade ou codificação inválida' using errcode='22023';end if;
  select array_agg(distinct (m[1])::int) into v_numbers from regexp_matches(v_plain,'(?in)^[[:space:]]*Art[.][[:space:]]*([0-9]{1,3})(?![0-9])','g') q(m);
  if v_spec.last_article>0 and (v_numbers is null or not(1=any(v_numbers)) or not(v_spec.last_article=any(v_numbers)) or (select count(*) from unnest(v_numbers) n where n between 1 and v_spec.last_article)<v_spec.min_articles) then raise exception 'Estrutura incompleta' using errcode='22023';end if;
  foreach v_a in array v_spec.markers loop if strpos(lower(regexp_replace(v_plain,'\s+',' ','g')),lower(v_a))=0 then raise exception 'Marcador ausente' using errcode='22023';end if;end loop;
  v_doc:=jsonb_build_object('schema','nexus-text-v1','texto',p_documento);
  v_col:=encode(sha256(convert_to(p_documento,'UTF8')),'hex');
  v_hash:=encode(sha256(convert_to(v_doc::text,'UTF8')),'hex');
 end if;
 v_fp:=encode(sha256(convert_to(jsonb_build_array(p_cod,p_coletado,p_fonte,p_bruto,p_documento,p_erro)::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended('nexus-sentinel:'||p_cod,0));
 select * into v_exists from public.nexus_consultas where chave=p_chave;
 if found then
   if v_exists.cod<>p_cod or v_exists.fingerprint<>v_fp then raise exception 'Chave reutilizada com conteúdo diferente' using errcode='22023'; end if;
   return jsonb_build_object('estado',v_exists.estado,'reenvio',true,'hash',v_exists.hash_atual);
 end if;
 select max(coletado_em) into v_last from public.nexus_consultas where cod=p_cod;
 if v_last is not null and p_coletado<=v_last then raise exception 'Consulta fora de ordem' using errcode='22023'; end if;
 select hash_atual into v_old from public.nexus_consultas where cod=p_cod and hash_atual is not null order by coletado_em desc limit 1;
 v_state:=case when v_doc is null then 'FALHA' when v_old is null then 'BASELINE' when v_old=v_hash then 'SEM_ALTERACAO' else 'POSSIVEL_ALTERACAO' end;
 if v_doc is not null then insert into public.nexus_versoes(cod,hash,documento,primeira_coleta) values(p_cod,v_hash,v_doc,p_coletado) on conflict(cod,hash) do nothing;end if;
 insert into public.nexus_consultas(chave,cod,coletado_em,fonte,estado,hash_anterior,hash_atual,hash_bruto,hash_coletor,erro,fingerprint) values(p_chave,p_cod,p_coletado,p_fonte,v_state,v_old,v_hash,p_bruto,v_col,p_erro,v_fp);
 if v_state='POSSIVEL_ALTERACAO' then
  select documento into v_ant from public.nexus_versoes where cod=p_cod and hash=v_old;
  if v_ant->>'schema' is distinct from 'nexus-text-v1' then raise exception 'Formato anterior incompatível' using errcode='22023'; end if;
  select coalesce(jsonb_agg(distinct id order by id),'[]'::jsonb) into v_ids from public.nexus_normas n cross join lateral unnest(n.assuntos) id
   where n.cod=p_cod or n.cod in (select unnest(ligada_a) from public.nexus_normas where cod=p_cod);
  v_prevlines:=string_to_array(v_ant->>'texto',E'\n');v_nextlines:=string_to_array(p_documento,E'\n');
  select min(i) into v_pos from generate_series(1,greatest(cardinality(v_prevlines),cardinality(v_nextlines))) i where v_prevlines[i] is distinct from v_nextlines[i];
  insert into public.nexus_alertas(consulta,cod,hash_anterior,hash_atual,diferencas) values(p_chave,p_cod,v_old,v_hash,
   jsonb_build_object('escopo','documento_integral','ids',v_ids,'artigos','[]'::jsonb,'primeira_linha',v_pos,
    'trecho_anterior',left(array_to_string(v_prevlines[greatest(1,v_pos-1):v_pos+2],E'\n'),1500),
    'trecho_atual',left(array_to_string(v_nextlines[greatest(1,v_pos-1):v_pos+2],E'\n'),1500)));
 end if;
 return jsonb_build_object('estado',v_state,'reenvio',false,'hash',v_hash,'alerta',v_state='POSSIVEL_ALTERACAO');
end;
$function$
;
revoke all on function public.nexus_registrar_v1(text,text,timestamptz,text,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.nexus_registrar_v1(text,text,timestamptz,text,text,text,text) to service_role;