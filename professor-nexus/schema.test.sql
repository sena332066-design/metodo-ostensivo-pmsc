\set ON_ERROR_STOP on
-- Synthetic roles and data only, in disposable postgres.
do $$begin
 if (select count(*) from pg_tables where schemaname='professor_nexus' and rowsecurity)<>5 then raise exception 'RLS';end if;
 if has_schema_privilege('anon','professor_nexus','USAGE') or has_schema_privilege('authenticated','professor_nexus','USAGE') then raise exception 'CLIENT_SCHEMA';end if;
 if has_function_privilege('authenticated','professor_nexus.reserve(uuid,uuid,text,text,integer,bigint)','EXECUTE') then raise exception 'CLIENT_RPC';end if;
 if professor_nexus.week_start('2026-12-28 02:59:59+00')<>'2026-12-21'::date or professor_nexus.week_start('2026-12-28 03:00:00+00')<>'2026-12-28'::date then raise exception 'WEEK_BOUNDARY';end if;
end$$;
insert into professor_nexus.members values('00000000-0000-0000-0000-000000000001','student',true),('00000000-0000-0000-0000-000000000002','admin',true),('00000000-0000-0000-0000-000000000003','student',false);
insert into professor_nexus.rubrics values('fixture',1,'{}',true);
set role service_role;
do $$declare
 a uuid:='00000000-0000-0000-0000-000000000001'; b uuid:='00000000-0000-0000-0000-000000000002'; x uuid; y uuid; k uuid; n int; v record;
 rep jsonb:='{"kind":"estimate","rubricId":"fixture","rubricVersion":1,"total":95}';
begin
 begin perform professor_nexus.reserve(a,gen_random_uuid(),repeat('a',64),'fixture',1,100);raise exception 'TEST_DISABLED';exception when others then if sqlerrm<>'PROVIDER_DISABLED' then raise;end if;end;
 update professor_nexus.settings set accepting=true,budget_microusd=100000;
 begin perform professor_nexus.reserve('00000000-0000-0000-0000-000000000003',gen_random_uuid(),repeat('a',64),'fixture',1,100);raise exception 'TEST_ACCESS';exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
 begin perform professor_nexus.reserve(a,gen_random_uuid(),repeat('a',64),'unknown',1,100);raise exception 'TEST_RUBRIC';exception when others then if sqlerrm<>'RUBRIC_UNAPPROVED' then raise;end if;end;
 k:=gen_random_uuid();
 select job_id into x from professor_nexus.reserve(a,k,repeat('a',64),'fixture',1,100);
 select * into v from professor_nexus.reserve(a,k,repeat('a',64),'fixture',1,100);if v.job_id<>x or not v.reused then raise exception 'IDEMPOTENT';end if;
 begin perform professor_nexus.reserve(a,k,repeat('b',64),'fixture',1,100);raise exception 'TEST_CONFLICT';exception when others then if sqlerrm<>'IDEMPOTENCY_CONFLICT' then raise;end if;end;
 select * into v from professor_nexus.reserve(a,gen_random_uuid(),repeat('a',64),'fixture',1,100);if v.job_id<>x or not v.reused then raise exception 'DUPLICATE';end if;
 begin perform professor_nexus.reserve(a,gen_random_uuid(),repeat('b',64),'fixture',1,100);raise exception 'TEST_INFLIGHT';exception when others then if sqlerrm<>'ALREADY_INFLIGHT' then raise;end if;end;
 if professor_nexus.claim(b,x) then raise exception 'CROSS_ACTOR';end if;
 if not professor_nexus.claim(a,x) or professor_nexus.claim(a,x) then raise exception 'CLAIM_ONCE';end if;
 begin perform professor_nexus.finish(b,x,'completed',10,rep);raise exception 'TEST_CROSS_ACTOR';exception when others then if sqlerrm<>'JOB_NOT_FOUND' then raise;end if;end;
 begin perform professor_nexus.finish(a,x,'completed',10,'{}');raise exception 'TEST_REPORT';exception when others then if sqlerrm<>'REPORT_REQUIRED' then raise;end if;end;
 perform professor_nexus.finish(a,x,'failed',10);
 -- Retry after confirmed failure does not consume weekly quota. New request key.
 select job_id into x from professor_nexus.reserve(a,gen_random_uuid(),repeat('a',64),'fixture',1,100);
 perform professor_nexus.claim(a,x);perform professor_nexus.finish(a,x,'completed',10,rep);perform professor_nexus.finish(a,x,'completed',10,rep);
 for i in 1..2 loop
 select job_id into y from professor_nexus.reserve(a,gen_random_uuid(),md5(i::text)||md5(i::text),'fixture',1,100);
 perform professor_nexus.claim(a,y);perform professor_nexus.finish(a,y,'completed',10,rep);
 end loop;
 if (select count(*) from professor_nexus.history(a))<>3 or (select count(*) from professor_nexus.history(b))<>0 then raise exception 'HISTORY';end if;
 begin perform professor_nexus.reserve(a,gen_random_uuid(),repeat('f',64),'fixture',1,100);raise exception 'TEST_QUOTA';exception when others then if sqlerrm<>'WEEKLY_LIMIT' then raise;end if;end;
 for i in 1..4 loop
 select job_id into y from professor_nexus.reserve(b,gen_random_uuid(),md5(i::text)||md5(i::text),'fixture',1,100);
 perform professor_nexus.claim(b,y);perform professor_nexus.finish(b,y,'completed',10,rep);
 end loop;
 if (select count(*) from professor_nexus.history(b))<>4 then raise exception 'ADMIN_QUOTA';end if;
 if (select spent_microusd from professor_nexus.settings)<>80 then raise exception 'COST_DOUBLE';end if;
 begin perform professor_nexus.reserve(b,gen_random_uuid(),repeat('e',64),'fixture',1,100000);raise exception 'TEST_BUDGET';exception when others then if sqlerrm<>'BUDGET_LIMIT' then raise;end if;end;
 select job_id into y from professor_nexus.reserve(b,gen_random_uuid(),repeat('e',64),'fixture',1,100);
 perform professor_nexus.claim(b,y);perform professor_nexus.finish(b,y,'reconcile',null);
 begin perform professor_nexus.reserve(b,gen_random_uuid(),repeat('d',64),'fixture',1,100);raise exception 'TEST_RECONCILE';exception when others then if sqlerrm<>'ALREADY_INFLIGHT' then raise;end if;end;
 perform professor_nexus.finish(b,y,'failed',101);
 if (select accepting from professor_nexus.settings) then raise exception 'OVERRUN_BLOCK';end if;
end$$;
reset role;
select 'PN_SQL_PASS: RLS, grants, week boundary, disabled, membership, rubric, idempotency, duplicate, in-flight, cross actor, claim, report, quota, admin, history, cost, budget, reconciliation, overrun';
