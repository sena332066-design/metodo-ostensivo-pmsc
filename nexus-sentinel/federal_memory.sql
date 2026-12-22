CREATE OR REPLACE FUNCTION public.nexus_registrar_federal(p_cod text, p_chave text, p_coletado timestamp with time zone, p_fonte text, p_bruto text, p_documento text, p_erro text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 v_path text; v_identity text; v_last_article int; v_min int; v_annexes text[]; v_tail text; v_fonte text;
 v_doc jsonb; v_ant jsonb; v_hash text; v_old text; v_fp text; v_col text;
 v_last timestamptz; v_state text; v_exists public.nexus_consultas%rowtype;
 v_plain text; v_numbers int[]; v_a text; v_ids jsonb; v_prevlines text[]; v_nextlines text[]; v_pos int;
begin
 if p_cod is distinct from 'LI-03' then raise exception 'Norma fora do escopo federal' using errcode='22023'; end if;
 v_fonte:='https://www2.camara.leg.br/legin/fed/lei/2023/lei-14751-12-dezembro-2023-795052-normaatualizada-pl.html';
 v_min:=25000; v_last_article:=44;
 if p_chave is null or length(p_chave) not between 1 and 160 or p_coletado is null or p_coletado>clock_timestamp()+interval '5 minutes' or p_fonte is distinct from v_fonte then
  raise exception 'Identidade, fonte ou data inválida' using errcode='22023';
 end if;
 if not exists(select 1 from public.nexus_normas where cod=p_cod and disciplina='Legislação Institucional' and tipo in ('principal','ligada')) then raise exception 'Catálogo inválido' using errcode='22023'; end if;
 if p_documento is null then
  if p_bruto is not null or p_erro is null or length(btrim(p_erro)) not between 1 and 1000 then raise exception 'Falha inválida' using errcode='22023'; end if;
 else
  if p_erro is not null or p_bruto is null or p_bruto !~ '^[0-9a-f]{64}$' or octet_length(p_documento)>1900000 or length(p_documento)<v_min then raise exception 'Captura inválida' using errcode='22023'; end if;
  v_plain:=replace(replace(p_documento,'[TACHADO]',''),'[/TACHADO]','');
  if regexp_replace(left(v_plain,1800),'\s+',' ','g') !~* 'LEI\s+N[º°o.]?\s*14\.?751\s*,?\s*DE\s+12\s+DE\s+DEZEMBRO\s+DE\s+2023'
     or regexp_replace(v_plain,'\s+',' ','g') !~* 'Brasília,\s*12 de dezembro de 2023'
     or (select count(*) from regexp_matches(regexp_replace(v_plain,'\s+',' ','g'),'publicado no DOU de 13/6/2024','gi'))<7
     or right(regexp_replace(v_plain,'\s+',' ','g'),1000) !~* 'Flavio José Roman'
     or strpos(v_plain,chr(65533))>0
   then raise exception 'Identidade, codificação ou promulgação inválida' using errcode='22023'; end if;
  select array_agg(distinct (m[1])::int) into v_numbers from regexp_matches(v_plain,'(?in)^[[:space:]]*Art[.][[:space:]]*([0-9]{1,3})(?![0-9])','g') as q(m);
  if v_numbers is null or exists(select 1 from generate_series(1,v_last_article) i where not(i=any(v_numbers))) then raise exception 'Artigos-base ausentes' using errcode='22023'; end if;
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
revoke all on function public.nexus_registrar_federal(text,text,timestamptz,text,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.nexus_registrar_federal(text,text,timestamptz,text,text,text,text) to service_role;
