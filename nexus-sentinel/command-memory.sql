
create table public.nexus_varreduras(
 id uuid primary key default gen_random_uuid(),
 solicitado_em timestamptz not null default clock_timestamp(),
 estado text not null default 'queued' check(estado in('queued','running','complete','partial','expired')),
 fontes text[] not null check(cardinality(fontes)>0),
 iniciado_em timestamptz,
 concluido_em timestamptz,
 run_id text,
 tentativa text,
 unique(run_id,tentativa)
);
create unique index nexus_varredura_uma_ativa on public.nexus_varreduras ((true)) where estado in('queued','running');
alter table public.nexus_varreduras enable row level security;
revoke all on public.nexus_varreduras from public,anon,authenticated,service_role;
grant select on public.nexus_varreduras to authenticated;
grant select,insert,update on public.nexus_varreduras to service_role;
create policy nexus_varreduras_owner on public.nexus_varreduras for select to authenticated using ((select public.mo_is_owner()));

create table public.nexus_alertas_conferidos(
 consulta text primary key references public.nexus_alertas(consulta),
 conferido_em timestamptz not null default clock_timestamp()
);
alter table public.nexus_alertas_conferidos enable row level security;
revoke all on public.nexus_alertas_conferidos from public,anon,authenticated,service_role;
grant select on public.nexus_alertas_conferidos to authenticated;
grant insert(consulta) on public.nexus_alertas_conferidos to authenticated;
create policy nexus_conferidos_read on public.nexus_alertas_conferidos for select to authenticated using ((select public.mo_is_owner()));
create policy nexus_conferidos_insert on public.nexus_alertas_conferidos for insert to authenticated with check ((select public.mo_is_owner()));

create function mo_private.nexus_solicitar_varredura() returns jsonb
language plpgsql security definer set search_path='' as $$
declare j public.nexus_varreduras%rowtype; f text[];
begin
 if auth.uid() is null or not exists(select 1 from public.mo_owner where user_id=auth.uid()) then raise exception 'Não autorizado' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(67220261222);
 update public.nexus_varreduras set estado='expired',concluido_em=clock_timestamp() where (estado='queued' and solicitado_em<now()-interval '90 minutes') or (estado='running' and iniciado_em<now()-interval '40 minutes');
 select * into j from public.nexus_varreduras where estado in('queued','running') limit 1;
 if found then return jsonb_build_object('resultado','existente','id',j.id,'estado',j.estado);end if;
 select * into j from public.nexus_varreduras order by concluido_em desc nulls last limit 1;
 if found and j.concluido_em>now()-interval '15 minutes' then return jsonb_build_object('resultado','intervalo','id',j.id,'liberado_em',j.concluido_em+interval '15 minutes');end if;
 select array_agg(cod order by cod) into f from public.nexus_status_geral where programada;
 if cardinality(f) is distinct from 31 then raise exception 'Escopo não homologado' using errcode='22023';end if;
 insert into public.nexus_varreduras(fontes) values(f) returning * into j;
 return jsonb_build_object('resultado','aceita','id',j.id,'estado',j.estado);
end;$$;
revoke all on function mo_private.nexus_solicitar_varredura() from public,anon,authenticated,service_role;
grant execute on function mo_private.nexus_solicitar_varredura() to authenticated;
create function public.nexus_solicitar_varredura() returns jsonb language sql security invoker set search_path='' as $$select mo_private.nexus_solicitar_varredura();$$;
revoke all on function public.nexus_solicitar_varredura() from public,anon,authenticated,service_role;
grant execute on function public.nexus_solicitar_varredura() to authenticated;

create function public.nexus_assumir_varredura(p_run text,p_tentativa text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.nexus_varreduras%rowtype;
begin
 if p_run is null or p_run !~ '^[0-9]{1,20}$' or p_tentativa is null or p_tentativa !~ '^[0-9]{1,6}$' then raise exception 'Execução inválida' using errcode='22023';end if;
 perform pg_catalog.pg_advisory_xact_lock(67220261222);
 update public.nexus_varreduras set estado='expired',concluido_em=clock_timestamp() where (estado='queued' and solicitado_em<now()-interval '90 minutes') or (estado='running' and iniciado_em<now()-interval '40 minutes');
 select * into j from public.nexus_varreduras where run_id=p_run and tentativa=p_tentativa;
 if found then if j.estado='running' then return to_jsonb(j);else return jsonb_build_object('estado','idle');end if;end if;
 if exists(select 1 from public.nexus_varreduras where estado='running') then return jsonb_build_object('estado','busy');end if;
 select * into j from public.nexus_varreduras where estado='queued' order by solicitado_em limit 1 for update;
 if not found then return jsonb_build_object('estado','idle');end if;
 update public.nexus_varreduras set estado='running',iniciado_em=clock_timestamp(),run_id=p_run,tentativa=p_tentativa where id=j.id returning * into j;
 return to_jsonb(j);
end;$$;

create function public.nexus_registrar_varredura(p_id uuid,p_run text,p_tentativa text,p_cod text,p_coletado timestamptz,p_fonte text,p_bruto text,p_documento text,p_erro text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.nexus_varreduras%rowtype; k text;
begin
 select * into j from public.nexus_varreduras where id=p_id for share;
 if not found or j.estado<>'running' or j.run_id is distinct from p_run or j.tentativa is distinct from p_tentativa or not coalesce(p_cod=any(j.fontes),false) or j.iniciado_em<now()-interval '40 minutes' or p_coletado is null or p_coletado<j.iniciado_em or p_coletado>now()+interval '30 seconds' then raise exception 'Varredura ou fonte inválida' using errcode='42501';end if;
 k:='NXCMD-'||p_cod||'-AUTO-'||p_run||'-'||p_tentativa;
 if p_cod='LI-01' then return public.nexus_registrar_piloto(k,p_coletado,p_fonte,p_bruto,p_documento,p_erro);
 elsif p_cod='LI-03' then return public.nexus_registrar_federal(p_cod,k,p_coletado,p_fonte,p_bruto,p_documento,p_erro);
 elsif p_cod in('LI-04','LI-05','LI-06','LI-07','LI-08','LI-09','LI-13','LI-14') then return public.nexus_registrar_institucional(p_cod,k,p_coletado,p_fonte,p_bruto,p_documento,p_erro);
 else return public.nexus_registrar_v1(p_cod,k,p_coletado,p_fonte,p_bruto,p_documento,p_erro);end if;
end;$$;

create function public.nexus_concluir_varredura(p_id uuid,p_run text,p_tentativa text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.nexus_varreduras%rowtype; n int; ok int; a int;
begin
 select * into j from public.nexus_varreduras where id=p_id for update;
 if not found or j.run_id is distinct from p_run or j.tentativa is distinct from p_tentativa or j.estado not in('running','complete','partial') then raise exception 'Execução inválida' using errcode='42501';end if;
 select count(*),count(*) filter(where c.hash_atual is not null),count(*) filter(where c.estado='POSSIVEL_ALTERACAO') into n,ok,a from public.nexus_consultas c where c.cod=any(j.fontes) and c.chave='NXCMD-'||c.cod||'-AUTO-'||p_run||'-'||p_tentativa;
 if j.estado='running' then update public.nexus_varreduras set estado=case when ok=cardinality(j.fontes) then 'complete' else 'partial' end,concluido_em=clock_timestamp() where id=j.id returning * into j;end if;
 return jsonb_build_object('estado',j.estado,'total',cardinality(j.fontes),'processadas',n,'validas',ok,'alteracoes',a,'falhas',n-ok,'sem_registro',cardinality(j.fontes)-n);
end;$$;
revoke all on function public.nexus_assumir_varredura(text,text),public.nexus_registrar_varredura(uuid,text,text,text,timestamptz,text,text,text,text),public.nexus_concluir_varredura(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.nexus_assumir_varredura(text,text),public.nexus_registrar_varredura(uuid,text,text,text,timestamptz,text,text,text,text),public.nexus_concluir_varredura(uuid,text,text) to service_role;

create view public.nexus_varredura_status with(security_invoker=true,security_barrier=true) as
select j.id,j.solicitado_em,j.iniciado_em,j.concluido_em,j.run_id,
case when (j.estado='queued' and j.solicitado_em<now()-interval '90 minutes') or (j.estado='running' and j.iniciado_em<now()-interval '40 minutes') then 'expired' else j.estado end estado,
cardinality(j.fontes) total,coalesce(c.processadas,0) processadas,coalesce(c.validas,0) validas,coalesce(c.falhas,0) falhas,coalesce(c.alteracoes,0) alteracoes
from public.nexus_varreduras j
left join lateral (select count(*) processadas,count(*) filter(where r.hash_atual is not null) validas,count(*) filter(where r.estado='FALHA') falhas,count(*) filter(where r.estado='POSSIVEL_ALTERACAO') alteracoes from public.nexus_consultas r where r.cod=any(j.fontes) and r.chave='NXCMD-'||r.cod||'-AUTO-'||j.run_id||'-'||j.tentativa) c on true;
revoke all on public.nexus_varredura_status from public,anon,authenticated,service_role;
grant select on public.nexus_varredura_status to authenticated;
