-- Aulas Ostensivas: leitura privada, sem alterar registros/XP/ORO.
CREATE TABLE public.mo_aulas_nativas (
 subject text NOT NULL CHECK(subject ~ '^#[0-9]{3}$' AND substring(subject from 2)::integer BETWEEN 1 AND 179),
 version integer NOT NULL CHECK(version>0),
 title text NOT NULL CHECK(length(title) BETWEEN 1 AND 250),
 body_html text NOT NULL CHECK(length(body_html) BETWEEN 200 AND 100000),
 source_sha256 text NOT NULL CHECK(source_sha256 ~ '^[0-9a-f]{64}$'),
 reviewed_at timestamptz NOT NULL DEFAULT now(),
 published boolean NOT NULL DEFAULT false,
 PRIMARY KEY(subject,version)
);
CREATE UNIQUE INDEX mo_aulas_nativas_ativa ON public.mo_aulas_nativas(subject) WHERE published;
ALTER TABLE public.mo_aulas_nativas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mo_aulas_nativas FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.mo_aulas_nativas TO authenticated;
CREATE POLICY aulas_nativas_titular ON public.mo_aulas_nativas FOR SELECT TO authenticated USING(published AND (select public.mo_is_owner()));
