
do $test$
declare u uuid; bad uuid:=gen_random_uuid(); j uuid; a jsonb; b jsonb; n int;
begin
 select user_id into strict u from public.mo_owner;
 select count(*) into n from public.nexus_consultas;
 if exists(select 1 from public.nexus_varreduras) then raise exception 'Fila não vazia';end if;
 begin
 perform set_config('request.jwt.claim.sub',u::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 execute 'set local role authenticated';
 a:=public.nexus_solicitar_varredura();j:=(a->>'id')::uuid;
 if a->>'resultado'<>'aceita' then raise exception 'solicitação';end if;
 b:=public.nexus_solicitar_varredura();if b->>'resultado'<>'existente' or b->>'id'<>j::text then raise exception 'duplicidade';end if;
 if (select total from public.nexus_varredura_status where id=j)<>31 then raise exception 'escopo';end if;
 begin update public.nexus_varreduras set estado='complete' where id=j;raise exception 'escrita indevida';exception when insufficient_privilege then null;end;
 execute 'reset role';
 a:=public.nexus_assumir_varredura('900000000000001','1');if a->>'estado'<>'running' or a->>'id'<>j::text then raise exception 'claim';end if;
 b:=public.nexus_assumir_varredura('900000000000001','1');if b->>'id'<>j::text then raise exception 'claim replay';end if;
 b:=public.nexus_assumir_varredura('900000000000002','1');if b->>'estado'<>'busy' then raise exception 'concurrency';end if;
 begin perform public.nexus_registrar_varredura(j,'900000000000002','1','LI-01',now(),'x',null,null,'COLETA_FALHOU');raise exception 'wrong runner';exception when insufficient_privilege then null;end;
 begin perform public.nexus_registrar_varredura(j,'900000000000001','1','LI-02',now(),'x',null,null,'COLETA_FALHOU');raise exception 'PDF accepted';exception when insufficient_privilege then null;end;
 a:=public.nexus_concluir_varredura(j,'900000000000001','1');if a->>'estado'<>'partial' or a->>'sem_registro'<>'31' then raise exception 'false complete';end if;
 b:=public.nexus_concluir_varredura(j,'900000000000001','1');if b<>a then raise exception 'finish replay';end if;
 execute 'set local role authenticated';
 b:=public.nexus_solicitar_varredura();if b->>'resultado'<>'intervalo' then raise exception 'cooldown';end if;
 execute 'reset role';
 perform set_config('request.jwt.claim.sub',bad::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',bad,'role','authenticated')::text,true);
 execute 'set local role authenticated';
 if exists(select 1 from public.nexus_varredura_status) then raise exception 'unauthorized read';end if;
 begin perform public.nexus_solicitar_varredura();raise exception 'unauthorized request';exception when insufficient_privilege then null;end;
 raise exception using errcode='PZ001',message='rollback';
 exception when sqlstate 'PZ001' then null;end;
 if exists(select 1 from public.nexus_varreduras) or (select count(*) from public.nexus_consultas)<>n then raise exception 'test residue';end if;
end;$test$;
