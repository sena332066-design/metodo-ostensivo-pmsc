-- Isolated simulation only. No production or full MO account deletion.
begin;
grant delete on professor_nexus.jobs,professor_nexus.members to service_role;
create function professor_nexus.retention_simulation() returns table(redacted bigint,purged bigint)
language plpgsql security invoker set search_path=pg_catalog as $$
declare r bigint;p bigint;begin
 perform 1 from professor_nexus.settings where singleton for update;
 update professor_nexus.jobs j set report=jsonb_build_object('kind','estimate','simulation',true,'deleted',true,'rubricId',j.rubric_id,'rubricVersion',j.rubric_version)
 where j.rubric_id='pmsc-002-2026-dec03-sim' and j.status='completed' and j.actual_microusd=0 and j.created_at<clock_timestamp()-interval '90 days' and j.report->>'simulation'='true' and j.report->>'deleted' is distinct from 'true';
 get diagnostics r=row_count;
 delete from professor_nexus.private_images i using professor_nexus.jobs j where i.job_id=j.id and j.rubric_id='pmsc-002-2026-dec03-sim' and j.status in ('completed','failed','cancelled') and j.actual_microusd=0;
 delete from professor_nexus.jobs j where j.rubric_id='pmsc-002-2026-dec03-sim' and j.status in ('completed','failed','cancelled') and j.actual_microusd=0 and j.created_at<clock_timestamp()-interval '180 days' and j.week_start<professor_nexus.week_start(clock_timestamp());
 get diagnostics p=row_count;return query select r,p;
end$$;
-- Controlled operator action; refuses live/nonfixture work. No automatic re-enrollment.
create function professor_nexus.erase_simulation_member(p_actor uuid) returns boolean
language plpgsql security invoker set search_path=pg_catalog as $$
begin
 perform 1 from professor_nexus.settings where singleton for update;
 perform 1 from professor_nexus.members where actor=p_actor for update;
 if not found then return false;end if;
 if exists(select 1 from professor_nexus.jobs where actor=p_actor and (rubric_id<>'pmsc-002-2026-dec03-sim' or status not in ('completed','failed','cancelled') or actual_microusd is distinct from 0)) then raise exception 'ERASURE_RECONCILIATION_REQUIRED';end if;
 delete from professor_nexus.private_images i using professor_nexus.jobs j where i.job_id=j.id and j.actor=p_actor;
 delete from professor_nexus.jobs where actor=p_actor;
 delete from professor_nexus.members where actor=p_actor;
 return true;
end$$;
revoke all on function professor_nexus.retention_simulation(),professor_nexus.erase_simulation_member(uuid) from public,anon,authenticated,service_role;
grant execute on function professor_nexus.retention_simulation(),professor_nexus.erase_simulation_member(uuid) to service_role;
commit;
