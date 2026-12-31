-- Candidate only, after schema.candidate.sql and storage.candidate.sql.
begin;
alter table professor_nexus.jobs add column touched_at timestamptz not null default clock_timestamp();
create function professor_nexus.touch_job() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
begin new.touched_at:=clock_timestamp();return new;end$$;
create trigger pn_touch before update of status on professor_nexus.jobs for each row execute function professor_nexus.touch_job();
create function professor_nexus.quota(p_actor uuid) returns table(role text,used bigint,limit_week integer,remaining bigint,week_start date)
language sql stable security invoker set search_path=pg_catalog as $$
 select m.role,count(j.id),case when m.role='student' then 3 else null end,case when m.role='student' then greatest(0,3-count(j.id)) else null end,professor_nexus.week_start(statement_timestamp())
 from professor_nexus.members m left join professor_nexus.jobs j on j.actor=m.actor and j.week_start=professor_nexus.week_start(statement_timestamp()) and j.status in ('reserved','running','completed','reconcile')
 where m.actor=p_actor and m.enabled group by m.role
$$;
-- Erase content while maintaining the accounting record and anti-duplication.
-- No real-user data or commercial retention policy approved.
create function professor_nexus.erase_report(p_actor uuid,p_job uuid) returns boolean
language plpgsql security invoker set search_path=pg_catalog as $$
begin
 perform 1 from professor_nexus.settings where singleton for update;
 update professor_nexus.jobs j set report=jsonb_build_object('kind','estimate','simulation',true,'deleted',true,'rubricId',j.rubric_id,'rubricVersion',j.rubric_version)
 where j.id=p_job and j.actor=p_actor and j.status='completed' and j.rubric_id='pmsc-002-2026-dec03-sim' and exists(select 1 from professor_nexus.members m where m.actor=p_actor and m.enabled);
 return found;
end$$;
create or replace function professor_nexus.history(p_actor uuid) returns table(job_id uuid,created_at timestamptz,report jsonb)
language sql stable security invoker set search_path=pg_catalog as $$
 select j.id,j.created_at,j.report from professor_nexus.jobs j join professor_nexus.members m on m.actor=j.actor and m.enabled where j.actor=p_actor and j.status='completed' and j.report->>'deleted' is distinct from 'true' order by j.created_at,j.id
$$;
-- Recovery only for zero-cost synthetic simulation jobs, never real provider jobs.
-- Lock follows reserve/finish order. Terminal state prevents delayed completion.
create function professor_nexus.recover_simulation() returns bigint
language plpgsql security invoker set search_path=pg_catalog as $$
declare n bigint;begin
 perform 1 from professor_nexus.settings where singleton for update;
 with changed as(
 update professor_nexus.jobs j set status=case when j.status='reserved' then 'cancelled' else 'failed' end,actual_microusd=0,report=null
 where j.rubric_id='pmsc-002-2026-dec03-sim' and j.status in ('reserved','running','reconcile') and j.touched_at<clock_timestamp()-interval '15 minutes' returning j.id
 ) select count(*) into n from changed;
 delete from professor_nexus.private_images i using professor_nexus.jobs j where i.job_id=j.id and j.rubric_id='pmsc-002-2026-dec03-sim' and j.status in ('completed','failed','cancelled');
 return n;
end$$;
-- Synchronize image insertion with recovery; no late image after terminal job.
create or replace function professor_nexus.image_put(p_actor uuid,p_job uuid,p_body bytea,p_mime text) returns boolean
language plpgsql security invoker set search_path=pg_catalog as $$
begin
 perform 1 from professor_nexus.jobs j join professor_nexus.members m on m.actor=j.actor and m.enabled where j.id=p_job and j.actor=p_actor and j.status='running' for update of j;
 if not found then return false;end if;
 insert into professor_nexus.private_images(job_id,body,mime) values(p_job,p_body,p_mime);return true;
end$$;
revoke all on function professor_nexus.touch_job(),professor_nexus.quota(uuid),professor_nexus.erase_report(uuid,uuid),professor_nexus.recover_simulation() from public,anon,authenticated,service_role;
grant execute on function professor_nexus.quota(uuid),professor_nexus.erase_report(uuid,uuid),professor_nexus.recover_simulation() to service_role;
commit;
