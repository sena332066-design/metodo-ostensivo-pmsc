-- Acionamento direto: reserva atômica por solicitação; a fila original continua soberana.
CREATE TABLE public.nexus_dispatch (
 job_id uuid PRIMARY KEY REFERENCES public.nexus_varreduras(id),
 ticket uuid NOT NULL,
 tentativas integer NOT NULL CHECK(tentativas BETWEEN 1 AND 2),
 estado text NOT NULL CHECK(estado IN ('reservado','aceito','falhou','incerto')),
 tentado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
 concluido_em timestamptz
);
ALTER TABLE public.nexus_dispatch ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.nexus_dispatch FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.nexus_dispatch TO service_role;
CREATE FUNCTION public.nexus_dispatch_reservar(p_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $f$
DECLARE j public.nexus_varreduras%rowtype; d public.nexus_dispatch%rowtype; t uuid;
BEGIN
 IF current_user<>'service_role' THEN RAISE EXCEPTION 'Acesso negado' USING ERRCODE='42501'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(67220261222);
 SELECT * INTO j FROM public.nexus_varreduras WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR j.estado<>'queued' OR j.solicitado_em<now()-interval '90 minutes' THEN RETURN jsonb_build_object('estado','nao_pendente'); END IF;
 SELECT * INTO d FROM public.nexus_dispatch WHERE job_id=p_id FOR UPDATE;
 IF FOUND THEN
  IF d.estado='aceito' THEN RETURN jsonb_build_object('estado','ja_aceito'); END IF;
  IF d.tentativas>=2 OR d.tentado_em>clock_timestamp()-interval '2 minutes' THEN RETURN jsonb_build_object('estado','aguardar'); END IF;
 END IF;
 t:=gen_random_uuid();
 INSERT INTO public.nexus_dispatch(job_id,ticket,tentativas,estado,tentado_em)
 VALUES(p_id,t,1,'reservado',clock_timestamp())
 ON CONFLICT(job_id) DO UPDATE SET ticket=excluded.ticket,tentativas=public.nexus_dispatch.tentativas+1,estado='reservado',tentado_em=excluded.tentado_em,concluido_em=null;
 RETURN jsonb_build_object('estado','reservado','ticket',t);
END $f$;
CREATE FUNCTION public.nexus_dispatch_finalizar(p_id uuid,p_ticket uuid,p_estado text) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $f$
BEGIN
 IF current_user<>'service_role' THEN RAISE EXCEPTION 'Acesso negado' USING ERRCODE='42501'; END IF;
 IF p_estado IS NULL OR p_estado NOT IN ('aceito','falhou','incerto') THEN RAISE EXCEPTION 'Estado inválido'; END IF;
 UPDATE public.nexus_dispatch SET estado=p_estado,concluido_em=clock_timestamp()
 WHERE job_id=p_id AND ticket=p_ticket AND estado='reservado';
 RETURN jsonb_build_object('registrado',FOUND);
END $f$;
REVOKE ALL ON FUNCTION public.nexus_dispatch_reservar(uuid),public.nexus_dispatch_finalizar(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.nexus_dispatch_reservar(uuid),public.nexus_dispatch_finalizar(uuid,uuid,text) TO service_role;
