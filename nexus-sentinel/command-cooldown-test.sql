
do $check$
declare u uuid; j uuid; a jsonb; b jsonb; n bigint;
begin
 select user_id into strict u from public.mo_owner;
 select count(*) into n from public.nexus_varreduras;
 if exists(select 1 from public.nexus_varreduras where estado in('queued','running')) then raise exception 'Varredura ativa';end if;
 begin
 perform set_config('request.jwt.claim.sub',u::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 execute 'set local role authenticated';
 a:=public.nexus_solicitar_varredura();if a->>'resultado'<>'aceita' then raise exception 'Não aceitou após um minuto';end if;
 j:=(a->>'id')::uuid;
 b:=public.nexus_solicitar_varredura();if b->>'resultado'<>'existente' or b->>'id'<>j::text then raise exception 'duplicidade';end if;
 execute 'reset role';
 update public.nexus_varreduras set estado='partial',concluido_em=clock_timestamp() where id=j;
 execute 'set local role authenticated';
 b:=public.nexus_solicitar_varredura();if b->>'resultado'<>'intervalo' then raise exception 'proteção de frequência';end if;
 if (b->>'liberado_em')::timestamptz>now()+interval '65 seconds' then raise exception 'intervalo inválido';end if;
 raise exception using errcode='PZ001',message='rollback';
 exception when sqlstate 'PZ001' then null;end;
 if (select count(*) from public.nexus_varreduras)<>n then raise exception 'resíduo';end if;
end;$check$;