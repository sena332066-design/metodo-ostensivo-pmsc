
-- Sentinel 0.2: memória do piloto LI-01. Nenhuma alteração em patrimônio.
create table public.nexus_versoes (
 cod text not null references public.nexus_normas(cod),
 hash text not null check (hash ~ '^[0-9a-f]{64}$'),
 documento jsonb not null check (jsonb_typeof(documento)='object'),
 primeira_coleta timestamptz not null,
 primary key(cod,hash)
);
create table public.nexus_consultas (
 chave text primary key check(length(chave) between 1 and 160),
 cod text not null references public.nexus_normas(cod),
 coletado_em timestamptz not null,
 recebido_em timestamptz not null default now(),
 fonte text not null,
 estado text not null check(estado in ('BASELINE','SEM_ALTERACAO','POSSIVEL_ALTERACAO','FALHA')),
 hash_anterior text,
 hash_atual text,
 hash_bruto text check(hash_bruto ~ '^[0-9a-f]{64}$'),
 hash_coletor text check(hash_coletor ~ '^[0-9a-f]{64}$'),
 erro text,
 fingerprint text not null check(fingerprint ~ '^[0-9a-f]{64}$'),
 unique(cod,chave),
 foreign key(cod,hash_anterior) references public.nexus_versoes(cod,hash),
 foreign key(cod,hash_atual) references public.nexus_versoes(cod,hash),
 check((estado='FALHA' and hash_atual is null and erro is not null and hash_bruto is null and hash_coletor is null)
 or (estado<>'FALHA' and hash_atual is not null and erro is null and hash_bruto is not null and hash_coletor is not null)),
 check((estado='BASELINE' and hash_anterior is null) or
 (estado='SEM_ALTERACAO' and hash_anterior is not null and hash_anterior=hash_atual) or
 (estado='POSSIVEL_ALTERACAO' and hash_anterior is not null and hash_anterior<>hash_atual) or estado='FALHA')
);
create index nexus_consultas_crono on public.nexus_consultas(cod,coletado_em desc);
create table public.nexus_alertas (
 consulta text primary key,
 cod text not null,
 hash_anterior text not null,
 hash_atual text not null,
 diferencas jsonb not null,
 criado_em timestamptz not null default now(),
 foreign key(cod,consulta) references public.nexus_consultas(cod,chave),
 foreign key(cod,hash_anterior) references public.nexus_versoes(cod,hash),
 foreign key(cod,hash_atual) references public.nexus_versoes(cod,hash),
 check(hash_anterior<>hash_atual)
);
create index nexus_alertas_cod on public.nexus_alertas(cod);
alter table public.nexus_versoes enable row level security;
alter table public.nexus_consultas enable row level security;
alter table public.nexus_alertas enable row level security;
revoke all on public.nexus_versoes,public.nexus_consultas,public.nexus_alertas from public,anon,authenticated,service_role;
grant select on public.nexus_versoes,public.nexus_consultas,public.nexus_alertas to authenticated;
create policy nexus_versoes_owner_select on public.nexus_versoes for select to authenticated using ((select public.mo_is_owner()));
create policy nexus_consultas_owner_select on public.nexus_consultas for select to authenticated using ((select public.mo_is_owner()));
create policy nexus_alertas_owner_select on public.nexus_alertas for select to authenticated using ((select public.mo_is_owner()));
-- O piloto usa o canal administrativo autorizado; nenhum segredo ou RPC de escrita exposto ao cliente.
create function public.nexus_registrar_piloto(p_chave text,p_coletado timestamptz,p_fonte text,p_bruto text,p_documento text,p_erro text)
returns jsonb language plpgsql security invoker set search_path='' as $fn$
declare
 v_cod constant text := 'LI-01';
 v_fonte constant text := 'https://leis.alesc.sc.gov.br/ato-normativo/7421/compilado';
 v_doc jsonb; v_ant jsonb; v_hash text; v_old text; v_fp text; v_col text;
 v_last timestamptz; v_state text; v_exists public.nexus_consultas%rowtype;
 v_delta jsonb; v_items jsonb; v_count int;
begin
 if p_chave is null or length(p_chave) not between 1 and 160 or p_coletado is null or p_coletado>clock_timestamp()+interval '5 minutes' or p_fonte is distinct from v_fonte then
   raise exception 'Identidade, fonte ou data inválida' using errcode='22023';
 end if;
 if p_documento is null then
   if p_bruto is not null or p_erro is null or length(btrim(p_erro)) not between 1 and 1000 then raise exception 'Falha inválida' using errcode='22023'; end if;
 else
   if p_erro is not null or p_bruto is null or p_bruto !~ '^[0-9a-f]{64}$' or octet_length(p_documento)>2000000 then raise exception 'Captura inválida' using errcode='22023'; end if;
   v_doc:=p_documento::jsonb;
   if jsonb_typeof(v_doc) is distinct from 'object' or jsonb_typeof(v_doc->'articles') is distinct from 'object'
     or jsonb_typeof(v_doc->'metadata') is distinct from 'string' or jsonb_typeof(v_doc->'annexes') is distinct from 'string'
     or length(btrim(v_doc->>'metadata'))=0 or length(btrim(v_doc->>'annexes'))=0 then raise exception 'Documento incompleto' using errcode='22023'; end if;
   if (select count(*) from jsonb_object_keys(v_doc))<>3
    or (v_doc->>'metadata') !~* 'LEI\s+N[º°o.]?\s*6[.]218'
    or (v_doc->>'metadata') !~* 'Versão Compilada'
    or (v_doc->>'annexes') !~* 'ANEXO\s+I(\s|$)'
    or (v_doc->>'annexes') !~* 'ANEXO\s+II(\s|$)'
    or exists(select 1 from generate_series(1,164) i where not (v_doc->'articles' ? i::text))
    or exists(select 1 from jsonb_each(v_doc->'articles') e where e.key !~ '^[1-9][0-9]{0,2}(-[A-Z])?$' or jsonb_typeof(e.value)<>'string' or length(btrim(e.value#>>'{}'))=0)
    then raise exception 'Identidade normativa ou artigos-base inválidos' using errcode='22023'; end if;
   if exists(select 1 from jsonb_object_keys(v_doc->'articles') k where split_part(k,'-',1)::int not between 1 and 164) then raise exception 'Artigo fora do piloto' using errcode='22023'; end if;
   v_col:=encode(sha256(convert_to(p_documento,'UTF8')),'hex');
   v_hash:=encode(sha256(convert_to(v_doc::text,'UTF8')),'hex');
 end if;
 v_fp:=encode(sha256(convert_to(jsonb_build_array(p_coletado,p_fonte,p_bruto,p_documento,p_erro)::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended('nexus-sentinel:'||v_cod,0));
 select * into v_exists from public.nexus_consultas where chave=p_chave;
 if found then
   if v_exists.fingerprint<>v_fp then raise exception 'Chave reutilizada com conteúdo diferente' using errcode='22023'; end if;
   return jsonb_build_object('estado',v_exists.estado,'reenvio',true,'hash',v_exists.hash_atual);
 end if;
 select max(coletado_em) into v_last from public.nexus_consultas where cod=v_cod;
 if v_last is not null and p_coletado<=v_last then raise exception 'Consulta fora de ordem' using errcode='22023'; end if;
 select hash_atual into v_old from public.nexus_consultas where cod=v_cod and hash_atual is not null order by coletado_em desc limit 1;
 if v_doc is null then v_state:='FALHA';
 elsif v_old is null then v_state:='BASELINE';
 elsif v_old=v_hash then v_state:='SEM_ALTERACAO';
 else v_state:='POSSIVEL_ALTERACAO';
 end if;
 if v_doc is not null then
   insert into public.nexus_versoes(cod,hash,documento,primeira_coleta) values(v_cod,v_hash,v_doc,p_coletado) on conflict(cod,hash) do nothing;
 end if;
 insert into public.nexus_consultas(chave,cod,coletado_em,fonte,estado,hash_anterior,hash_atual,hash_bruto,hash_coletor,erro,fingerprint)
 values(p_chave,v_cod,p_coletado,p_fonte,v_state,v_old,v_hash,p_bruto,v_col,p_erro,v_fp);
 if v_state='POSSIVEL_ALTERACAO' then
   select documento into v_ant from public.nexus_versoes where cod=v_cod and hash=v_old;
   select coalesce(jsonb_agg(jsonb_build_object('artigo',k,'antes',a,'depois',b,'ids',case
      when n between 1 and 32 then jsonb_build_array('#001')
      when n between 33 and 60 then jsonb_build_array('#064')
      when n between 61 and 73 then jsonb_build_array('#063')
      when n between 74 and 107 then jsonb_build_array('#062')
      when n between 108 and 134 then jsonb_build_array('#061')
      when n between 140 and 164 then jsonb_build_array('#060')
      else '[]'::jsonb end) order by n,k),'[]'::jsonb) into v_items
   from (select coalesce(o.key,j.key) k,split_part(coalesce(o.key,j.key),'-',1)::int n,o.value a,j.value b
      from jsonb_each(v_ant->'articles') o full join jsonb_each(v_doc->'articles') j on o.key=j.key
      where o.value is distinct from j.value) d;
   v_delta:=jsonb_build_object('artigos',v_items,'metadados_alterados',v_ant->'metadata' is distinct from v_doc->'metadata','anexos_alterados',v_ant->'annexes' is distinct from v_doc->'annexes');
   insert into public.nexus_alertas(consulta,cod,hash_anterior,hash_atual,diferencas) values(p_chave,v_cod,v_old,v_hash,v_delta);
 end if;
 return jsonb_build_object('estado',v_state,'reenvio',false,'hash',v_hash,'alerta',v_state='POSSIVEL_ALTERACAO');
end;
$fn$;
revoke all on function public.nexus_registrar_piloto(text,timestamptz,text,text,text,text) from public,anon,authenticated,service_role;
