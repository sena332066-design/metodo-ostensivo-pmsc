create view public.nexus_alertas_painel with(security_invoker=true,security_barrier=true) as
select a.consulta,a.cod,a.criado_em,a.diferencas,n.titulo,c.fonte,k.conferido_em
from public.nexus_alertas a join public.nexus_normas n on n.cod=a.cod
join public.nexus_consultas c on c.chave=a.consulta
left join public.nexus_alertas_conferidos k on k.consulta=a.consulta;
revoke all on public.nexus_alertas_painel from public,anon,authenticated,service_role;
grant select on public.nexus_alertas_painel to authenticated;