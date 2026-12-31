-- Candidate only: apply after schema.candidate.sql on disposable PostgreSQL.
begin;
create table professor_nexus.private_images(
 job_id uuid primary key references professor_nexus.jobs(id),
 body bytea not null check(octet_length(body)>0 and octet_length(body)<=10485760),
 mime text not null check(mime in ('image/png','image/jpeg','image/webp')),
 created_at timestamptz not null default clock_timestamp()
);
alter table professor_nexus.private_images enable row level security;
revoke all on professor_nexus.private_images from public,anon,authenticated,service_role;
grant select,insert,delete on professor_nexus.private_images to service_role;
create function professor_nexus.image_put(p_actor uuid,p_job uuid,p_body bytea,p_mime text) returns boolean
language plpgsql security invoker set search_path=pg_catalog as $$
begin
 insert into professor_nexus.private_images(job_id,body,mime)
 select j.id,p_body,p_mime from professor_nexus.jobs j join professor_nexus.members m on m.actor=j.actor and m.enabled where j.id=p_job and j.actor=p_actor and j.status='running';
 return found;
end$$;
create function professor_nexus.image_read(p_actor uuid,p_job uuid) returns table(body bytea,mime text)
language sql stable security invoker set search_path=pg_catalog as $$
 select i.body,i.mime from professor_nexus.private_images i join professor_nexus.jobs j on j.id=i.job_id join professor_nexus.members m on m.actor=j.actor and m.enabled where j.actor=p_actor and j.id=p_job and j.status='running'
$$;
create function professor_nexus.image_purge(p_actor uuid,p_job uuid) returns boolean
language plpgsql security invoker set search_path=pg_catalog as $$
begin
 delete from professor_nexus.private_images i using professor_nexus.jobs j where j.id=i.job_id and j.id=p_job and j.actor=p_actor;
 return found;
end$$;
revoke all on function professor_nexus.image_put(uuid,uuid,bytea,text),professor_nexus.image_read(uuid,uuid),professor_nexus.image_purge(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function professor_nexus.image_put(uuid,uuid,bytea,text),professor_nexus.image_read(uuid,uuid),professor_nexus.image_purge(uuid,uuid) to service_role;
commit;
