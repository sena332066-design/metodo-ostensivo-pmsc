CREATE OR REPLACE FUNCTION mo_private.nexus_solicitar_varredura()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare j public.nexus_varreduras%rowtype; f text[];
begin
 if auth.uid() is null or not exists(select 1 from public.mo_owner where user_id=auth.uid()) then raise exception 'Não autorizado' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(67220261222);
 update public.nexus_varreduras set estado='expired',concluido_em=clock_timestamp() where (estado='queued' and solicitado_em<now()-interval '90 minutes') or (estado='running' and iniciado_em<now()-interval '40 minutes');
 select * into j from public.nexus_varreduras where estado in('queued','running') limit 1;
 if found then return jsonb_build_object('resultado','existente','id',j.id,'estado',j.estado);end if;
 select * into j from public.nexus_varreduras order by concluido_em desc nulls last limit 1;
 if found and j.concluido_em>now()-interval '1 minute' then return jsonb_build_object('resultado','intervalo','id',j.id,'liberado_em',j.concluido_em+interval '1 minute');end if;
 select array_agg(cod order by cod) into f from public.nexus_status_geral where programada;
 if cardinality(f) is distinct from 31 then raise exception 'Escopo não homologado' using errcode='22023';end if;
 insert into public.nexus_varreduras(fontes) values(f) returning * into j;
 return jsonb_build_object('resultado','aceita','id',j.id,'estado',j.estado);
end;$function$
;
