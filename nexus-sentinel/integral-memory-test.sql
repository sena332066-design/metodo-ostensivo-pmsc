-- Run after candidate DDL, inside the same explicit transaction, then ROLLBACK.
-- Synthetic technical fixtures only. Transaction must be rolled back.
do $test$
declare a text;b text;ah text;bh text;t timestamptz:=now()-interval '1 hour';r jsonb;n int:=0;
j jsonb; k jsonb; st jsonb; st2 jsonb; x text; xh text; y text; yh text;
begin
 a:=jsonb_build_object('documento',jsonb_build_object('text','DECRETO-LEI Nº 3.688 '||repeat('fixture técnica ',1000)))::text;
 b:=replace(a,'fixture técnica','outro conteúdo técnico');
 ah:=encode(sha256(convert_to(a,'UTF8')),'hex');bh:=encode(sha256(convert_to(b,'UTF8')),'hex');
 r:=public.nexus_r82_record('N82-LCP','1-1',t,a,ah,null);if r->>'status'<>'BASELINE' then raise exception 'baseline';end if;n:=n+1;
 r:=public.nexus_r82_record('N82-LCP','1-1',t,a,ah,null);if r->>'replay'<>'true' then raise exception 'replay';end if;n:=n+1;
 r:=public.nexus_r82_record('N82-LCP','2-1',t+interval '1 minute',a,ah,null);if r->>'status'<>'SEM_ALTERACAO' then raise exception 'unchanged';end if;n:=n+1;
 r:=public.nexus_r82_record('N82-LCP','3-1',t+interval '2 minutes',null,null,'COLETA_FALHOU');if r->>'status'<>'FALHA' or r->>'previous_hash'<>ah then raise exception 'failure retained';end if;n:=n+1;
 r:=public.nexus_r82_record('N82-LCP','4-1',t+interval '3 minutes',b,bh,null);if r->>'status'<>'POSSIVEL_ALTERACAO' or r->>'previous_hash'<>ah or r->>'changes'<>'1' then raise exception 'change';end if;n:=n+1;
 r:=public.nexus_r82_record('N82-LCP','5-1',t+interval '4 minutes',a,ah,null);if r->>'status'<>'POSSIVEL_ALTERACAO' or r->>'previous_hash'<>bh then raise exception 'return';end if;n:=n+1;
 if (select count(*) from public.nexus_r82_documents)<>2 or (select count(*) from public.nexus_r82_checks)<>5 then raise exception 'counts';end if;n:=n+1;
 begin perform public.nexus_r82_record('N82-LCP','1-1',t,b,bh,null);raise exception 'conflicting replay accepted';exception when sqlstate '22023' then n:=n+1;end;
 begin perform public.nexus_r82_record('N82-LCP','6-1',t,a,ah,null);raise exception 'stale accepted';exception when sqlstate '22023' then n:=n+1;end;
 begin perform public.nexus_r82_record('N82-LCP','6-1',t+interval '5 minutes',a,repeat('0',64),null);raise exception 'hash accepted';exception when sqlstate '22023' then n:=n+1;end;
 begin perform public.nexus_r82_record('UNAPPROVED','6-1',t,a,ah,null);raise exception 'unapproved source accepted';exception when sqlstate '22023' then n:=n+1;end;
 begin perform public.nexus_r82_record('N82-LCP','6-1',t,a,ah,'COLETA_FALHOU');raise exception 'failure with payload';exception when sqlstate '22023' then n:=n+1;end;
 begin perform public.nexus_r82_record('DC-02','6-1',t,a,ah,null);raise exception 'wrong identity';exception when sqlstate '22023' then n:=n+1;end;
 select jsonb_object_agg('ART:'||i,jsonb_build_object('versions',jsonb_build_array('fixture técnica'))) into j from generate_series(1,196) k(i);
 j:=j||jsonb_build_object('ART:109-A',jsonb_build_object('versions',jsonb_build_array('fixture A')),'ART:109-B',jsonb_build_object('versions',jsonb_build_array('fixture B')),'ART:109-C',jsonb_build_object('versions',jsonb_build_array('fixture C')),'META',jsonb_build_object('text','fixture'),'ADCT',jsonb_build_object('text','fixture'),'DOCUMENTO_INTEGRAL',jsonb_build_object('text','CONSTITUIÇÃO DO ESTADO DE SANTA CATARINA DE 1989 '||repeat('fixture técnica ',8000)));
 x:=j::text;xh:=encode(sha256(convert_to(x,'UTF8')),'hex');r:=public.nexus_r82_record('DC-02','1-1',t,x,xh,null);if r->>'status'<>'BASELINE' then raise exception 'CE baseline';end if;n:=n+1;
 select jsonb_object_agg('BOPM/2026/'||lpad(i::text,4,'0'),jsonb_build_object('date','2026-01-01')) into j from generate_series(1,5) k(i);
 k:=(j-'BOPM/2026/0001')||jsonb_build_object('BOPM/2026/0006',jsonb_build_object('date','2026-01-01'));
 x:=j::text;xh:=encode(sha256(convert_to(x,'UTF8')),'hex');y:=k::text;yh:=encode(sha256(convert_to(y,'UTF8')),'hex');
 r:=public.nexus_r82_record('N82-BOPM','1-1',t,x,xh,null);if r->>'status'<>'BASELINE' then raise exception 'BOPM baseline';end if;n:=n+1;
 r:=public.nexus_r82_record('N82-BOPM','2-1',t+interval '1 minute',y,yh,null);if r->>'changes'<>'1' then raise exception 'BOPM rotation';end if;n:=n+1;
 r:=public.nexus_r82_record('N82-BOPM','3-1',t+interval '2 minutes',x,xh,null);if r->>'changes'<>'0' then raise exception 'BOPM known return';end if;n:=n+1;
 select jsonb_object_agg(i::text,jsonb_build_object('status','SEM_MARCA_CANCELAMENTO','text','Exemplo técnico fictício para teste de persistência, sem conteúdo jurídico.')) into st from generate_series(1,676) k(i);
 x:=st::text;xh:=encode(sha256(convert_to(x,'UTF8')),'hex');r:=public.nexus_r82_record('N82-STJ-SUMULAS','1-1',t,x,xh,null);if r->>'status'<>'BASELINE' then raise exception 'STJ baseline';end if;n:=n+1;
 st2:=jsonb_set(st,'{1,status}','"CANCELADA_EXPLICITA"'::jsonb);y:=st2::text;yh:=encode(sha256(convert_to(y,'UTF8')),'hex');
 r:=public.nexus_r82_record('N82-STJ-SUMULAS','2-1',t+interval '1 minute',y,yh,null);
 if r->>'changes'<>'1' or (select changes->0->>'kind' from public.nexus_r82_checks where source='N82-STJ-SUMULAS' and run_key='2-1')<>'CANCELAMENTO_INDICADO_REVISAR' then raise exception 'STJ cancellation';end if;n:=n+1;
 y:=(st2-'3')::text;yh:=encode(sha256(convert_to(y,'UTF8')),'hex');
 begin perform public.nexus_r82_record('N82-STJ-SUMULAS','3-1',t+interval '2 minutes',y,yh,null);raise exception 'STJ truncation accepted';exception when sqlstate '22023' then n:=n+1;end;
 if has_function_privilege('anon','public.nexus_r82_record(text,text,timestamptz,text,text,text)','EXECUTE') or has_function_privilege('authenticated','public.nexus_r82_record(text,text,timestamptz,text,text,text)','EXECUTE') or not has_function_privilege('service_role','public.nexus_r82_record(text,text,timestamptz,text,text,text)','EXECUTE') then raise exception 'execute grants';end if;n:=n+1;
 if has_table_privilege('authenticated','public.nexus_r82_documents','INSERT') or has_table_privilege('anon','public.nexus_r82_documents','SELECT') or has_table_privilege('service_role','public.nexus_r82_documents','DELETE') then raise exception 'table grants';end if;n:=n+1;
 if n<>22 then raise exception 'test count %',n;end if;
end $test$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claim.role','authenticated',true);
set local role authenticated;
do $rls$ begin if exists(select 1 from public.nexus_r82_documents) or exists(select 1 from public.nexus_r82_checks) then raise exception 'RLS failed';end if;end $rls$;
reset role;
select 'R82_SQL_PASS' as status,23 as checks;
