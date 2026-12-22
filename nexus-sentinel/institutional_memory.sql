CREATE OR REPLACE FUNCTION public.nexus_registrar_institucional(p_cod text, p_chave text, p_coletado timestamp with time zone, p_fonte text, p_bruto text, p_documento text, p_erro text)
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
 select s.path,s.identity,s.last_article,s.min_chars,s.annexes,s.tail into v_path,v_identity,v_last_article,v_min,v_annexes,v_tail from (values
 ('LI-04','21345/documento','LEI\s+COMPLEMENTAR\s+N[º°o.]?\s*587\M',22,10000,array[]::text[],'Governador do Estado'),
 ('LI-05','21457/documento','LEI\s+COMPLEMENTAR\s+N[º°o.]?\s*801\M',52,20000,array['ANEXO I','ANEXO II'],'4.572'),
 ('LI-06','20899/documento','LEI\s+COMPLEMENTAR\s+N[º°o.]?\s*765\M',16,8000,array['ANEXO I','ANEXO II','ANEXO III','ANEXO IV'],'Assinatura do responsável pelo recebimento do Termo de Opção'),
 ('LI-07','52563/compilado','DECRETO\s+N[º°o.]?\s*1\.?601\M',176,100000,array['ANEXO ÚNICO'],'1º de janeiro de 2022'),
 ('LI-08','6383/documento','LEI\s+N[º°o.]?\s*5\.?209\M',15,5000,array[]::text[],'Governador do Estado'),
 ('LI-09','7420/documento','LEI\s+N[º°o.]?\s*6\.?217\M',62,20000,array[]::text[],'Governador do Estado'),
 ('LI-13','21318/documento','LEI\s+N[º°o.]?\s*18\.?321\M',2,500,array[]::text[],'Governador do Estado'),
 ('LI-14','45621/documento','DECRETO\s+N[º°o.]?\s*1\.?479\M',18,35000,array['ANEXO I','ANEXO II','ANEXO III','ANEXO IV'],'Dimensão: elevado')
 ) as s(cod,path,identity,last_article,min_chars,annexes,tail) where s.cod=p_cod;
 if not found then raise exception 'Norma fora da expansão autorizada' using errcode='22023'; end if;
 v_fonte:='https://leis.alesc.sc.gov.br/ato-normativo/'||v_path;
 if p_chave is null or length(p_chave) not between 1 and 160 or p_coletado is null or p_coletado>clock_timestamp()+interval '5 minutes' or p_fonte is distinct from v_fonte then
  raise exception 'Identidade, fonte ou data inválida' using errcode='22023';
 end if;
 if not exists(select 1 from public.nexus_normas where cod=p_cod and disciplina='Legislação Institucional' and tipo in ('principal','ligada')) then raise exception 'Catálogo inválido' using errcode='22023'; end if;
 if p_documento is null then
  if p_bruto is not null or p_erro is null or length(btrim(p_erro)) not between 1 and 1000 then raise exception 'Falha inválida' using errcode='22023'; end if;
 else
  if p_erro is not null or p_bruto is null or p_bruto !~ '^[0-9a-f]{64}$' or octet_length(p_documento)>1900000 or length(p_documento)<v_min then raise exception 'Captura inválida' using errcode='22023'; end if;
  v_plain:=replace(replace(p_documento,'[TACHADO]',''),'[/TACHADO]','');
  if regexp_replace(left(v_plain,500),'\s+',' ','g') !~* ('^'||v_identity) or
    (p_cod='LI-07' and left(v_plain,300) !~* 'Versão compilada') or
    strpos(lower(regexp_replace(right(v_plain,1500),'\s+',' ','g')),lower(v_tail))=0
    then raise exception 'Identidade ou final inválido' using errcode='22023'; end if;
  select array_agg(distinct (m[1])::int) into v_numbers from regexp_matches(v_plain,'(?in)^[[:space:]]*Art[.][[:space:]]*([0-9]{1,3})(?![0-9])','g') as q(m);
  if v_numbers is null or exists(select 1 from generate_series(1,v_last_article) i where not(i=any(v_numbers))) then raise exception 'Artigos-base ausentes' using errcode='22023'; end if;
  foreach v_a in array v_annexes loop
   if v_plain !~* ('(?n)^'||replace(v_a,' ','\s+')||'(\s|$)') then raise exception 'Anexo ausente' using errcode='22023'; end if;
  end loop;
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

revoke all on function public.nexus_registrar_institucional(text,text,timestamptz,text,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.nexus_registrar_institucional(text,text,timestamptz,text,text,text,text) to service_role;
grant select on public.nexus_normas to service_role;
