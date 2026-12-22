
-- Teste transacional, todos os dados sintéticos revertidos via subtransação.
do $test$
declare a jsonb;b jsonb;r jsonb; t timestamptz:=clock_timestamp()-interval '1 hour'; h text:=repeat('a',64);
 f constant text:='https://leis.alesc.sc.gov.br/ato-normativo/7421/compilado';
begin
 if exists(select 1 from public.nexus_consultas) then raise exception 'Piloto não vazio: teste interrompido'; end if;
 select jsonb_build_object('metadata','LEI Nº 6.218 Versão Compilada — SINTÉTICO','annexes','ANEXO I exemplo ANEXO II exemplo','articles',jsonb_object_agg(i::text,'Teste sintético '||i)) into a from generate_series(1,164) i;
 b:=jsonb_set(a,'{articles,35}','"Alteração fictícia"'::jsonb);
 begin
 r:=public.nexus_registrar_piloto('TESTE-1',t,f,h,a::text,null);
 if r->>'estado'<>'BASELINE' then raise exception 'baseline'; end if;
 r:=public.nexus_registrar_piloto('TESTE-1',t,f,h,a::text,null);
 if r->>'reenvio'<>'true' then raise exception 'reenvio'; end if;
 begin
 perform public.nexus_registrar_piloto('TESTE-1',t,f,h,b::text,null);
 raise exception 'não rejeitou conflito';
 exception when sqlstate '22023' then null; end;
 r:=public.nexus_registrar_piloto('TESTE-2',t+interval '1 second',f,h,a::text,null);
 if r->>'estado'<>'SEM_ALTERACAO' then raise exception 'igual'; end if;
 r:=public.nexus_registrar_piloto('TESTE-3',t+interval '2 second',f,null,null,'Falha sintética');
 if r->>'estado'<>'FALHA' then raise exception 'falha'; end if;
 r:=public.nexus_registrar_piloto('TESTE-4',t+interval '3 second',f,h,b::text,null);
 if r->>'estado'<>'POSSIVEL_ALTERACAO' then raise exception 'alteração'; end if;
 if (select diferencas#>>'{artigos,0,ids,0}' from public.nexus_alertas where consulta='TESTE-4') is distinct from '#064' then raise exception 'mapa'; end if;
 if (select jsonb_array_length(diferencas->'artigos') from public.nexus_alertas where consulta='TESTE-4')<>1 then raise exception 'delta'; end if;
 r:=public.nexus_registrar_piloto('TESTE-4',t+interval '3 second',f,h,b::text,null);
 if r->>'reenvio'<>'true' then raise exception 'alerta repetido'; end if;
 r:=public.nexus_registrar_piloto('TESTE-5',t+interval '4 second',f,h,a::text,null);
 if r->>'estado'<>'POSSIVEL_ALTERACAO' then raise exception 'retorno'; end if;
 r:=public.nexus_registrar_piloto('TESTE-6',t+interval '5 second',f,h,b::text,null);
 if r->>'estado'<>'POSSIVEL_ALTERACAO' then raise exception 'reincidência'; end if;
 begin
 perform public.nexus_registrar_piloto('TESTE-7',t+interval '1 second',f,h,a::text,null);
 raise exception 'aceitou fora de ordem';
 exception when sqlstate '22023' then null; end;
 begin
 perform public.nexus_registrar_piloto('TESTE-8',t+interval '6 second',f,h,(a#-'{articles,35}')::text,null);
 raise exception 'aceitou incompleto';
 exception when sqlstate '22023' then null; end;
 begin
 perform public.nexus_registrar_piloto('TESTE-9',t+interval '6 second','https://example.invalid',h,a::text,null);
 raise exception 'aceitou fonte errada';
 exception when sqlstate '22023' then null; end;
 if (select count(*) from public.nexus_versoes)<>2 or (select count(*) from public.nexus_consultas)<>6 or (select count(*) from public.nexus_alertas)<>3 then raise exception 'contagem'; end if;
 raise exception using errcode='PZ001',message='rollback sintético deliberado';
 exception when sqlstate 'PZ001' then null;
 end;
 if exists(select 1 from public.nexus_versoes) or exists(select 1 from public.nexus_consultas) or exists(select 1 from public.nexus_alertas) then raise exception 'resíduo de teste'; end if;
end;
$test$;
select 'PASS: 15 verificações de persistência, conciliação, rejeição e rollback' as resultado;
