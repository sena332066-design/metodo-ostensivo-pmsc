-- R82: candidate schema, not an applied migration. Payload is canonical records JSON (UTF-8).
create table public.nexus_r82_documents (
 source text not null check(source in ('DC-02','N82-LCP','N82-BOPM','N82-STJ-SUMULAS')),
 hash text not null check(hash ~ '^[0-9a-f]{64}$'),
 payload text not null check(octet_length(payload) between 2 and 1900000),
 primary key(source,hash),
 check(hash=encode(sha256(convert_to(payload,'UTF8')),'hex'))
);
create table public.nexus_r82_checks (
 source text not null check(source in ('DC-02','N82-LCP','N82-BOPM','N82-STJ-SUMULAS')),
 run_key text not null check(run_key ~ '^[0-9]{1,20}-[0-9]{1,6}$'),
 captured_at timestamptz not null,
 status text not null check(status in ('BASELINE','SEM_ALTERACAO','POSSIVEL_ALTERACAO','FALHA')),
 hash text,
 previous_hash text,
 error_code text check(error_code in ('COLETA_FALHOU','CAPTURAS_DIVERGENTES','VALIDACAO_FALHOU')),
 changes jsonb not null check(jsonb_typeof(changes)='array'),
 primary key(source,run_key),
 foreign key(source,hash) references public.nexus_r82_documents(source,hash),
 foreign key(source,previous_hash) references public.nexus_r82_documents(source,hash),
 check((status='FALHA' and hash is null and error_code is not null) or (status<>'FALHA' and hash is not null and error_code is null))
);
create index nexus_r82_checks_order on public.nexus_r82_checks(source,captured_at desc);
create index nexus_r82_checks_hash on public.nexus_r82_checks(source,hash);
create index nexus_r82_checks_previous on public.nexus_r82_checks(source,previous_hash);
alter table public.nexus_r82_documents enable row level security;
alter table public.nexus_r82_checks enable row level security;
revoke all on public.nexus_r82_documents,public.nexus_r82_checks from public,anon,authenticated,service_role;
grant select on public.nexus_r82_documents,public.nexus_r82_checks to authenticated;
grant select,insert on public.nexus_r82_documents,public.nexus_r82_checks to service_role;
create policy nexus_r82_documents_owner on public.nexus_r82_documents for select to authenticated using ((select public.mo_is_owner()));
create policy nexus_r82_checks_owner on public.nexus_r82_checks for select to authenticated using ((select public.mo_is_owner()));
create function public.nexus_r82_record(p_source text,p_run text,p_at timestamptz,p_payload text,p_hash text,p_error text)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $fn$
declare
 v_old public.nexus_r82_checks%rowtype; v_prev text; v_latest timestamptz; v_state text;
 v_doc jsonb; v_before jsonb:='{}'::jsonb; v_text text; v_n int; v_max int; v_changes jsonb:='[]'::jsonb;
begin
 if p_source is null or p_source not in ('DC-02','N82-LCP','N82-BOPM','N82-STJ-SUMULAS') or p_run is null or p_run !~ '^[0-9]{1,20}-[0-9]{1,6}$' or p_at is null or p_at > now()+interval '5 minutes' then
  raise exception 'invalid identity' using errcode='22023';
 end if;
 if p_error is not null then
  if p_error not in ('COLETA_FALHOU','CAPTURAS_DIVERGENTES','VALIDACAO_FALHOU') or p_payload is not null or p_hash is not null then raise exception 'invalid failure' using errcode='22023';end if;
 else
  if p_payload is null or p_hash is null or octet_length(p_payload)>1900000 or p_hash !~ '^[0-9a-f]{64}$' or p_hash<>encode(sha256(convert_to(p_payload,'UTF8')),'hex') then raise exception 'invalid payload hash' using errcode='22023';end if;
  begin v_doc:=p_payload::jsonb;exception when invalid_text_representation then raise exception 'invalid json' using errcode='22023';end;
  if jsonb_typeof(v_doc) is distinct from 'object' or v_doc='{}'::jsonb then raise exception 'invalid shape' using errcode='22023';end if;
  select count(*) into v_n from jsonb_object_keys(v_doc);
  if p_source='DC-02' then
   v_text:=v_doc#>>'{DOCUMENTO_INTEGRAL,text}';
   if v_text is null or length(v_text)<100000 or left(v_text,600)!~*'CONSTITUIÇÃO DO ESTADO DE SANTA CATARINA DE 1989' or not (v_doc ?& array['META','ADCT','ART:109-A','ART:109-B','ART:109-C','ART:196']) or v_n<80 or exists(select 1 from jsonb_each(v_doc) e where case when e.key in ('META','ADCT','DOCUMENTO_INTEGRAL') then jsonb_typeof(e.value->'text') is distinct from 'string' else e.key !~ '^ART:[0-9]{1,3}(-[A-Z])?$' or jsonb_typeof(e.value->'versions') is distinct from 'array' end) then raise exception 'invalid CE records' using errcode='22023';end if;
  elsif p_source='N82-LCP' then
   v_text:=v_doc#>>'{documento,text}';
   if v_n<>1 or v_text is null or length(v_text)<12000 or left(v_text,1800)!~*'DECRETO-LEI[[:space:]]+N[º°o.]?[[:space:]]*3[.]?688' then raise exception 'invalid LCP records' using errcode='22023';end if;
  elsif p_source='N82-BOPM' then
   if v_n not between 5 and 50 or exists(select 1 from jsonb_each(v_doc) e where e.key !~ '^(BOPM|BEPM)/[0-9]{4}/[0-9]{4}$' or jsonb_typeof(e.value->'date') is distinct from 'string' or e.value->>'date' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or left(e.value->>'date',4)<>split_part(e.key,'/',2)) then raise exception 'invalid BOPM window' using errcode='22023';end if;
  else
   if v_n<676 or v_n>2000 or exists(select 1 from jsonb_each(v_doc) e where e.key !~ '^[1-9][0-9]{0,3}$' or coalesce(e.value->>'status','') not in ('SEM_MARCA_CANCELAMENTO','CANCELADA_EXPLICITA') or coalesce(length(e.value->>'text'),0)<40) then raise exception 'invalid STJ records' using errcode='22023';end if;
   select max(key::int) into v_max from jsonb_object_keys(v_doc) as k(key);
   if v_max<>v_n or exists(select 1 from generate_series(1,v_max) as k(i) where not v_doc ? i::text) then raise exception 'incomplete STJ sequence' using errcode='22023';end if;
  end if;
 end if;
 perform pg_advisory_xact_lock(hashtextextended('nexus-r82:'||p_source,0));
 select * into v_old from public.nexus_r82_checks where source=p_source and run_key=p_run;
 if found then
  if v_old.captured_at is distinct from p_at or v_old.hash is distinct from p_hash or v_old.error_code is distinct from p_error then raise exception 'conflicting replay' using errcode='22023';end if;
  return jsonb_build_object('status',v_old.status,'hash',v_old.hash,'previous_hash',v_old.previous_hash,'changes',jsonb_array_length(v_old.changes),'replay',true);
 end if;
 select max(captured_at) into v_latest from public.nexus_r82_checks where source=p_source;
 if v_latest is not null and p_at<=v_latest then raise exception 'stale capture' using errcode='22023';end if;
 select c.hash,d.payload::jsonb into v_prev,v_before from public.nexus_r82_checks c join public.nexus_r82_documents d on d.source=c.source and d.hash=c.hash where c.source=p_source and c.status<>'FALHA' order by c.captured_at desc limit 1;
 if p_error is not null then v_state:='FALHA';
 else
  if p_source='N82-STJ-SUMULAS' and v_prev is not null and exists(select 1 from jsonb_object_keys(v_before) as k(key) where not v_doc ? key) then raise exception 'STJ regression' using errcode='22023';end if;
  if v_prev is not null and v_prev<>p_hash then
   select coalesce(jsonb_agg(jsonb_build_object('key',k,'kind',case when not v_before ? k then 'NOVO_REGISTRO' when not v_doc ? k then 'AUSENTE_NA_CAPTURA_REVISAR' when v_doc->k->>'status'='CANCELADA_EXPLICITA' and v_before->k->>'status' is distinct from 'CANCELADA_EXPLICITA' then 'CANCELAMENTO_INDICADO_REVISAR' else 'CONTEUDO_ALTERADO_REVISAR' end) order by k),'[]'::jsonb) into v_changes
   from (select jsonb_object_keys(v_before) k union select jsonb_object_keys(v_doc) k) x
   where v_before->k is distinct from v_doc->k
    and (p_source<>'N82-BOPM' or (v_doc ? k and (v_before ? k or not exists(select 1 from public.nexus_r82_documents d where d.source=p_source and d.payload::jsonb->k=v_doc->k))));
  end if;
  insert into public.nexus_r82_documents(source,hash,payload) values(p_source,p_hash,p_payload) on conflict(source,hash) do nothing;
  v_state:=case when v_prev is null then 'BASELINE' when v_prev=p_hash then 'SEM_ALTERACAO' else 'POSSIVEL_ALTERACAO' end;
 end if;
 insert into public.nexus_r82_checks(source,run_key,captured_at,status,hash,previous_hash,error_code,changes) values(p_source,p_run,p_at,v_state,p_hash,v_prev,p_error,v_changes);
 return jsonb_build_object('status',v_state,'hash',p_hash,'previous_hash',v_prev,'changes',jsonb_array_length(v_changes),'replay',false);
end $fn$;
revoke all on function public.nexus_r82_record(text,text,timestamptz,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.nexus_r82_record(text,text,timestamptz,text,text,text) to service_role;
