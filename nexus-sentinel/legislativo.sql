-- Radar legislativo independente; não altera normas, questões ou patrimônio.
CREATE TABLE public.nexus_legislativo_eventos (
 chave text PRIMARY KEY CHECK(length(chave) BETWEEN 1 AND 180),
 materia text NOT NULL CHECK(length(materia) BETWEEN 1 AND 160),
 etapa text NOT NULL CHECK(etapa IN ('PROPOSTA','TRAMITACAO','APROVACAO','VETO_REJEITADO','ENCAMINHADO_PROMULGACAO','PUBLICACAO_A_CONFERIR')),
 data_evento date NOT NULL CHECK(data_evento BETWEEN date '1900-01-01' AND current_date),
 titulo text NOT NULL CHECK(length(titulo) BETWEEN 1 AND 250),
 resumo text NOT NULL CHECK(length(resumo) BETWEEN 1 AND 1500),
 fonte text NOT NULL CHECK(fonte ~ '^https://(www[.]congressonacional[.]leg[.]br|www[.]camara[.]leg[.]br|dadosabertos[.]camara[.]leg[.]br|www25[.]senado[.]leg[.]br)/'),
 ids text[] NOT NULL DEFAULT '{}' CHECK(ids <@ ARRAY['#002','#011']::text[]),
 origem text NOT NULL CHECK(origem IN ('VERIFICACAO_DOCUMENTAL','COLETA_AUTOMATICA')),
 registrado_em timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.nexus_legislativo_status (
 fonte text PRIMARY KEY CHECK(fonte IN ('congresso-vet-1-2026','camara-propostas','camara-pl-1469-2020')),
 estado text NOT NULL CHECK(estado IN ('PENDENTE','OK','FALHA')),
 ultima_tentativa timestamptz,
 ultima_valida timestamptz,
 detalhe text NOT NULL DEFAULT '' CHECK(length(detalhe)<=300)
);
ALTER TABLE public.nexus_legislativo_eventos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nexus_legislativo_status ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.nexus_legislativo_eventos,public.nexus_legislativo_status FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.nexus_legislativo_eventos,public.nexus_legislativo_status TO authenticated;
GRANT SELECT,INSERT,UPDATE ON public.nexus_legislativo_eventos,public.nexus_legislativo_status TO service_role;
CREATE POLICY radar_owner_events ON public.nexus_legislativo_eventos FOR SELECT TO authenticated USING ((select public.mo_is_owner()));
CREATE POLICY radar_owner_status ON public.nexus_legislativo_status FOR SELECT TO authenticated USING ((select public.mo_is_owner()));
CREATE INDEX nexus_legislativo_data_idx ON public.nexus_legislativo_eventos(data_evento DESC,registrado_em DESC);
INSERT INTO public.nexus_legislativo_status(fonte,estado,detalhe) VALUES
 ('congresso-vet-1-2026','PENDENTE','Veto 1/2026: aguarda primeira coleta automática'),
 ('camara-propostas','PENDENTE','Descoberta de propostas recentes por palavras-chave'),
 ('camara-pl-1469-2020','PENDENTE','Acompanhamento do PL 1469/2020');
INSERT INTO public.nexus_legislativo_eventos(chave,materia,etapa,data_evento,titulo,resumo,fonte,ids,origem) VALUES
('vet-1-2026:rejeitado:2026-12-17','PL 1469/2020 · VET 1/2026','VETO_REJEITADO','2026-12-17','Idade máxima de ingresso nas PMs e CBMs: veto derrubado','Congresso rejeitou o veto total. Texto prevê 35 anos para oficiais e praças e 40 para oficiais médicos, de saúde ou de outras especializações, aferidos na publicação do edital. Ainda exige promulgação e publicação; não implica alteração automática do edital PMSC.','https://www.congressonacional.leg.br/propostas-legislativas/vetos/-/veto/detalhe/17929',ARRAY['#002','#011'],'VERIFICACAO_DOCUMENTAL'),
('vet-1-2026:promulgacao:2026-12-21','PL 1469/2020 · VET 1/2026','ENCAMINHADO_PROMULGACAO','2026-12-21','PL da idade máxima encaminhado para promulgação','Mensagem do Congresso Nacional nº 129/2026 encaminhou o autógrafo à Presidência em 21/12. Publicação e vigência ainda não confirmadas nesta verificação.','https://www.congressonacional.leg.br/propostas-legislativas/vetos/-/veto/detalhe/17929',ARRAY['#002','#011'],'VERIFICACAO_DOCUMENTAL');
CREATE FUNCTION public.nexus_legislativo_registrar(p_fonte text,p_estado text,p_eventos jsonb,p_detalhe text) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $radar$
DECLARE n int;
BEGIN
 IF current_user<>'service_role' THEN RAISE EXCEPTION 'Acesso negado' USING ERRCODE='42501'; END IF;
 IF p_fonte NOT IN ('congresso-vet-1-2026','camara-propostas','camara-pl-1469-2020') OR p_estado NOT IN ('OK','FALHA') OR jsonb_typeof(p_eventos) IS DISTINCT FROM 'array' OR jsonb_array_length(p_eventos)>100 OR (p_estado='FALHA' AND jsonb_array_length(p_eventos)<>0) THEN RAISE EXCEPTION 'Lote inválido'; END IF;
 INSERT INTO public.nexus_legislativo_eventos(chave,materia,etapa,data_evento,titulo,resumo,fonte,ids,origem)
 SELECT x.chave,x.materia,x.etapa,x.data_evento,x.titulo,x.resumo,x.fonte,x.ids,'COLETA_AUTOMATICA'
 FROM jsonb_to_recordset(p_eventos) x(chave text,materia text,etapa text,data_evento date,titulo text,resumo text,fonte text,ids text[])
 ON CONFLICT(chave) DO NOTHING;
 GET DIAGNOSTICS n=ROW_COUNT;
 UPDATE public.nexus_legislativo_status SET estado=p_estado,ultima_tentativa=now(),ultima_valida=CASE WHEN p_estado='OK' THEN now() ELSE ultima_valida END,detalhe=left(coalesce(p_detalhe,''),300) WHERE fonte=p_fonte;
 IF NOT FOUND THEN RAISE EXCEPTION 'Fonte ausente'; END IF;
 RETURN jsonb_build_object('estado',p_estado,'novos',n);
END $radar$;
REVOKE ALL ON FUNCTION public.nexus_legislativo_registrar(text,text,jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.nexus_legislativo_registrar(text,text,jsonb,text) TO service_role;
