-- OSC #008: preparacao estrutural, sem aposentadoria ou mudanca patrimonial.
ALTER TABLE public.mo_questions ADD COLUMN retired_at timestamptz, ADD COLUMN curriculum text;
ALTER TABLE public.mo_questions ADD CONSTRAINT mo_questions_curriculum_check CHECK (curriculum IS NULL OR (curriculum='verbos-v1' AND subject='#008'));
CREATE UNIQUE INDEX mo_questions_active_slot_uniq ON public.mo_questions(user_id,subject,tipo,n) WHERE retired_at IS NULL;
ALTER TABLE public.mo_questions DROP CONSTRAINT mo_questions_user_id_subject_tipo_n_key;
ALTER POLICY mo_questions_sel ON public.mo_questions USING (((SELECT public.mo_is_owner()) AND user_id=(SELECT auth.uid())) AND retired_at IS NULL);
ALTER POLICY mo_questions_ins ON public.mo_questions WITH CHECK (((SELECT public.mo_is_owner()) AND user_id=(SELECT auth.uid())) AND retired_at IS NULL);
ALTER POLICY mo_questions_upd ON public.mo_questions USING (((SELECT public.mo_is_owner()) AND user_id=(SELECT auth.uid())) AND retired_at IS NULL) WITH CHECK (((SELECT public.mo_is_owner()) AND user_id=(SELECT auth.uid())) AND retired_at IS NULL);
ALTER POLICY mo_attempts_ins ON public.mo_attempts WITH CHECK ((SELECT public.mo_is_owner()) AND user_id=(SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.mo_questions q WHERE q.id=mo_attempts.question_id AND q.user_id=(SELECT auth.uid()) AND q.subject=mo_attempts.subject AND q.retired_at IS NULL));
CREATE VIEW public.mo_curriculum_legacy WITH (security_invoker=true,security_barrier=true) AS
SELECT s.user_id,x->>'key' AS record_key,x->>'subject' AS subject,'Relações sintático-semânticas e função textual dos vocábulos'::text AS old_title
FROM public.mo_state s CROSS JOIN LATERAL jsonb_array_elements(s.records) x
WHERE x->>'subject'='#008' AND x->>'kind'='quiz' AND EXISTS (
 SELECT 1 FROM public.mo_attempts a LEFT JOIN public.mo_questions q ON q.id=a.question_id AND q.retired_at IS NULL
 WHERE a.user_id=s.user_id AND a.subject='#008' AND q.id IS NULL AND a.block_id=CASE WHEN x->>'key' ~ '^oq-[0-9a-f]{32}-008$' THEN split_part(x->>'key','-',2)::uuid WHEN x->>'key' ~ '^mco-[0-9]+-008-quiz-[0-9a-f]{32}$' THEN split_part(x->>'key','-',5)::uuid ELSE NULL END
);
REVOKE ALL ON public.mo_curriculum_legacy FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.mo_curriculum_legacy TO authenticated;
CREATE OR REPLACE VIEW public.mo_recuperacao WITH (security_invoker=true,security_barrier=true) AS  WITH ult AS (
         SELECT DISTINCT ON (a.user_id, a.question_id) a.user_id,
            a.question_id,
            a.ok,
            a.conf,
            a.p_k,
            a.created_at,
            a.belief,
            a.diag
           FROM mo_attempts a
          WHERE (NOT a.retest)
          ORDER BY a.user_id, a.question_id, a.created_at DESC
        ), ent AS (
         SELECT a.user_id,
            a.question_id,
            min(a.created_at) FILTER (WHERE (NOT a.ok)) AS entrou
           FROM mo_attempts a
          WHERE (NOT a.retest)
          GROUP BY a.user_id, a.question_id
        ), cnt AS (
         SELECT a.user_id,
            a.question_id,
            (count(*))::integer AS n_desde
           FROM (mo_attempts a
             JOIN ent e_1 ON (((e_1.user_id = a.user_id) AND (e_1.question_id = a.question_id))))
          WHERE ((NOT a.retest) AND (e_1.entrou IS NOT NULL) AND (a.created_at >= e_1.entrou))
          GROUP BY a.user_id, a.question_id
        )
 SELECT u.user_id,
    u.question_id,
    q.subject,
    q.tag,
    q.banco,
    u.p_k,
    c.n_desde AS tentativas,
    true AS pendente
   FROM (((ult u
     JOIN ent e ON (((e.user_id = u.user_id) AND (e.question_id = u.question_id))))
     JOIN cnt c ON (((c.user_id = u.user_id) AND (c.question_id = u.question_id))))
     JOIN mo_questions q ON ((q.id = u.question_id)))
  WHERE ((q.retired_at IS NULL) AND (e.entrou IS NOT NULL) AND (NOT (u.ok AND (u.conf = 'certeza'::text) AND (u.p_k >= (0.95)::double precision) AND ((u.belief IS NULL) OR (u.belief !~~ '{"v":2,%'::text) OR (u.diag = 'Domínio'::text)))));
CREATE OR REPLACE VIEW public.mo_reforco_necessidade WITH (security_invoker=true) AS  WITH ult AS (
         SELECT DISTINCT ON (a.user_id, a.question_id) a.user_id,
            a.question_id,
            a.ok,
            a.diag,
            a.created_at
           FROM mo_attempts a
          WHERE (NOT a.retest)
          ORDER BY a.user_id, a.question_id, a.created_at DESC
        ), fragil AS (
         SELECT u.user_id,
            q.subject,
            q.tag,
            u.created_at
           FROM (ult u
             JOIN mo_questions q ON ((q.id = u.question_id)))
          WHERE (q.retired_at IS NULL AND u.ok AND (u.diag = 'Acerto frágil'::text) AND (q.tag IS NOT NULL))
        ), fragil_pend AS (
         SELECT f.user_id,
            f.subject,
            f.tag
           FROM fragil f
          WHERE (NOT (EXISTS ( SELECT 1
                   FROM (mo_attempts a
                     JOIN mo_questions r ON ((r.id = a.question_id)))
                  WHERE ((a.user_id = f.user_id) AND (r.retired_at IS NULL) AND (r.banco = 'reforco'::text) AND (r.subject = f.subject) AND (r.tag = f.tag) AND a.ok AND (NOT a.retest) AND ((a.belief IS NULL) OR (a.belief !~~ '{"v":2,%'::text) OR (a.diag = 'Domínio'::text)) AND (a.created_at > f.created_at)))))
        ), vul AS (
         SELECT a.user_id,
            a.subject,
            a.tag,
            count(*) AS total,
            count(*) FILTER (WHERE (a.diag <> 'Domínio'::text)) AS falhas,
            max(a.created_at) FILTER (WHERE (a.diag <> 'Domínio'::text)) AS ultima
           FROM mo_attempts a
          WHERE ((a.tag IS NOT NULL) AND (NOT a.retest) AND EXISTS (SELECT 1 FROM public.mo_questions aq WHERE aq.id=a.question_id AND aq.retired_at IS NULL))
          GROUP BY a.user_id, a.subject, a.tag
        ), vul_pend AS (
         SELECT v.user_id,
            v.subject,
            v.tag
           FROM vul v
          WHERE ((v.falhas >= 2) AND ((v.falhas * 2) >= v.total) AND (NOT (EXISTS ( SELECT 1
                   FROM (mo_attempts a
                     JOIN mo_questions r ON ((r.id = a.question_id)))
                  WHERE ((a.user_id = v.user_id) AND (r.retired_at IS NULL) AND (r.banco = 'reforco'::text) AND (r.subject = v.subject) AND (r.tag = v.tag) AND a.ok AND (NOT a.retest) AND ((a.belief IS NULL) OR (a.belief !~~ '{"v":2,%'::text) OR (a.diag = 'Domínio'::text)) AND (a.created_at > v.ultima))))))
        )
 SELECT user_id,
    subject,
    tag,
    (count(*))::integer AS necessidades
   FROM ( SELECT fragil_pend.user_id,
            fragil_pend.subject,
            fragil_pend.tag
           FROM fragil_pend
        UNION ALL
         SELECT vul_pend.user_id,
            vul_pend.subject,
            vul_pend.tag
           FROM vul_pend) n
  GROUP BY user_id, subject, tag;
CREATE OR REPLACE VIEW public.mo_reforco_pendente WITH (security_invoker=true) AS  SELECT id AS question_id,
    user_id,
    subject,
    tag
   FROM mo_questions q
  WHERE ((q.retired_at IS NULL) AND (banco = 'reforco'::text) AND (NOT (EXISTS ( SELECT 1
           FROM mo_attempts a
          WHERE (a.question_id = q.id)))) AND (EXISTS ( SELECT 1
           FROM mo_reforco_necessidade n
          WHERE ((n.user_id = q.user_id) AND (n.subject = q.subject) AND (n.tag = q.tag)))));
CREATE OR REPLACE VIEW public.mo_vulnerability WITH (security_invoker=true) AS SELECT a.user_id,a.subject,a.tag,count(*) AS total,count(*) FILTER (WHERE a.diag<>'Domínio') AS falhas,count(*) FILTER (WHERE a.diag='Falso conhecimento') AS falso_conhecimento FROM public.mo_attempts a JOIN public.mo_questions q ON q.id=a.question_id WHERE q.retired_at IS NULL GROUP BY a.user_id,a.subject,a.tag;
CREATE OR REPLACE FUNCTION public.mo_mco_transition_core(old_v jsonb, new_v jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
BEGIN
 IF jsonb_typeof(old_v) IS DISTINCT FROM 'array' OR jsonb_typeof(new_v) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
 IF jsonb_array_length(old_v)>50000 OR jsonb_array_length(new_v)>50000 THEN RETURN false; END IF;
 RETURN (
WITH base(subject,discipline) AS (VALUES
('#001',0),
('#002',0),
('#003',0),
('#004',1),
('#005',5),
('#006',6),
('#007',3),
('#008',2),
('#009',0),
('#010',0),
('#011',0),
('#012',0),
('#013',1),
('#014',7),
('#015',1),
('#016',1),
('#017',6),
('#018',6),
('#019',6),
('#020',8),
('#021',2),
('#022',2),
('#023',4),
('#024',8),
('#025',2),
('#026',4),
('#027',5),
('#028',6),
('#029',5),
('#030',5),
('#031',2),
('#032',7),
('#033',7),
('#034',7),
('#035',7),
('#036',8),
('#037',2),
('#038',2),
('#039',6),
('#040',8),
('#041',3),
('#042',2),
('#043',2),
('#044',4),
('#045',8),
('#046',6),
('#047',3),
('#048',8),
('#049',4),
('#050',2),
('#051',3),
('#052',1),
('#053',4),
('#054',3),
('#055',3),
('#056',5),
('#057',1),
('#058',2),
('#059',4),
('#060',0),
('#061',0),
('#062',0),
('#063',0),
('#064',0),
('#065',0),
('#066',3),
('#067',1),
('#068',3),
('#069',4),
('#070',5),
('#071',5),
('#072',5),
('#073',1),
('#074',1),
('#075',2),
('#076',8),
('#077',3),
('#078',1),
('#079',1),
('#080',1),
('#081',8),
('#082',1),
('#083',5),
('#084',5),
('#085',8),
('#086',8),
('#087',4),
('#088',4),
('#089',5),
('#090',1),
('#091',1),
('#092',1),
('#093',1),
('#094',3),
('#095',3),
('#096',3),
('#097',2),
('#098',2),
('#099',6),
('#100',6),
('#101',7),
('#102',7),
('#103',7),
('#104',7),
('#105',7),
('#106',7),
('#107',7),
('#108',7),
('#109',7),
('#110',4),
('#111',4),
('#112',8),
('#113',3),
('#114',2),
('#115',2),
('#116',5),
('#117',5),
('#118',5),
('#119',4),
('#120',4),
('#121',4),
('#122',4),
('#123',4),
('#124',1),
('#125',1),
('#126',3),
('#127',2),
('#128',4),
('#129',4),
('#130',4),
('#131',4),
('#132',8),
('#133',1),
('#134',6),
('#135',6),
('#136',3),
('#137',3),
('#138',3),
('#139',3),
('#140',3),
('#141',2),
('#142',5),
('#143',5),
('#144',5),
('#145',5),
('#146',3),
('#147',4),
('#148',6),
('#149',8),
('#150',8),
('#151',8),
('#152',2),
('#153',3),
('#154',2),
('#155',6),
('#156',6),
('#157',6),
('#158',3),
('#159',3),
('#160',3),
('#161',3),
('#162',3),
('#163',3),
('#164',3),
('#165',3),
('#166',2),
('#167',4),
('#168',4),
('#169',4),
('#170',4),
('#171',4),
('#172',4),
('#173',4),
('#174',4),
('#175',4),
('#176',1),
('#177',1),
('#178',1),
('#179',1)
), oldrows AS MATERIALIZED (
 SELECT x->>'key' k,x->>'subject' subject,x->>'kind' kind,(x->>'r')::int r,
 CASE WHEN x->>'key' LIKE 'mco-%' THEN split_part(x->>'key','-',2)::int END step FROM jsonb_array_elements(old_v) x
), newrows AS MATERIALIZED (
 SELECT x->>'key' k,x->>'subject' subject,x->>'kind' kind,
 CASE WHEN x->>'key' LIKE 'mco-%' THEN split_part(x->>'key','-',2)::int END step FROM jsonb_array_elements(new_v) x
), oldslots AS MATERIALIZED (SELECT step,min(subject) subject,bool_or(kind<>'void') completed FROM oldrows WHERE step IS NOT NULL GROUP BY step),
 newslots AS MATERIALIZED (SELECT step,min(subject) subject,bool_or(kind<>'void') completed FROM newrows WHERE step IS NOT NULL GROUP BY step),
 position AS (SELECT coalesce(min(step) FILTER (WHERE NOT completed),count(*)::int) step,count(*)::int old_count FROM oldslots),
 totals AS (SELECT subject,sum(r) r FROM oldrows WHERE NOT EXISTS (SELECT 1 FROM public.mo_curriculum_legacy l WHERE l.user_id=auth.uid() AND l.record_key=oldrows.k) GROUP BY subject),
 target AS MATERIALIZED (SELECT p.step,p.old_count,coalesce((SELECT subject FROM oldslots o WHERE o.step=p.step),(SELECT b.subject FROM base b LEFT JOIN totals t USING(subject) WHERE b.discipline=p.step%9 ORDER BY coalesce(t.r,0),b.subject LIMIT 1)) subject FROM position p),
 removed_slots AS (SELECT step,subject FROM oldslots EXCEPT SELECT step,subject FROM newslots),
 added_active AS (SELECT k,step,subject FROM newrows WHERE step IS NOT NULL AND kind<>'void' EXCEPT SELECT k,step,subject FROM oldrows WHERE step IS NOT NULL AND kind<>'void')
SELECT NOT EXISTS(SELECT 1 FROM removed_slots)
 AND NOT EXISTS(SELECT 1 FROM newslots n CROSS JOIN target t WHERE n.step>=t.old_count AND (n.step<>t.step OR n.subject IS DISTINCT FROM t.subject OR NOT n.completed))
 AND NOT EXISTS(SELECT 1 FROM added_active n CROSS JOIN target t WHERE n.step<>t.step OR n.subject IS DISTINCT FROM t.subject));
EXCEPTION WHEN others THEN RETURN false;
END; $function$;
CREATE OR REPLACE FUNCTION mo_private.mo_homologar_bloco(p_block uuid, p_attempts jsonb, p_date date DEFAULT CURRENT_DATE)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$ declare v_uid uuid := (select auth.uid()); v_new jsonb; v_n integer; v_old jsonb; v_step integer; v_target text; begin if v_uid is null or not public.mo_is_owner() then raise exception 'Acesso negado'; end if; if jsonb_typeof(p_attempts) is distinct from 'array' or jsonb_array_length(p_attempts) not between 1 and 200 then raise exception 'Bloco inválido'; end if; if p_block is null or p_date is null then raise exception 'Bloco inválido'; end if;
 select records into v_old from public.mo_state where user_id=v_uid for update;
 if v_old is null then raise exception 'Estado do motor não encontrado'; end if;
 if exists(select 1 from jsonb_to_recordset(p_attempts) a(question_id uuid,retest boolean) where question_id is null)
 or (select count(distinct (question_id,coalesce(retest,false))) from jsonb_to_recordset(p_attempts) a(question_id uuid,retest boolean)) <> jsonb_array_length(p_attempts) then raise exception 'Questões duplicadas ou inválidas'; end if;
 select count(*) into v_n from public.mo_attempts where user_id=v_uid and block_id=p_block;
 if v_n>0 then
  if v_n<>jsonb_array_length(p_attempts) or exists(select 1 from jsonb_to_recordset(p_attempts) a(question_id uuid, chosen smallint, conf text, how text, cmd_ok boolean, cause text, why text, hit_how text, belief text, rule text, struck text, secs integer, diag text, p_k real, p_f real, p_g real, retest boolean) left join public.mo_attempts t on t.user_id=v_uid and t.block_id=p_block and t.question_id=a.question_id and t.retest=coalesce(a.retest,false)
  where t.question_id is null or (to_jsonb(t)-array['user_id','block_id','subject','ok','tag','created_at']) is distinct from (to_jsonb(a)||jsonb_build_object('struck',coalesce(a.struck,''),'retest',coalesce(a.retest,false)))) then raise exception 'Bloco já homologado com conteúdo diferente'; end if;
  return (select count(distinct subject)::int from public.mo_attempts where user_id=v_uid and block_id=p_block);
 end if;
 -- Reteste deve suceder a resposta principal errada da mesma questão; nunca substituí-la.
 if exists(with a as (select e.ord,x.* from jsonb_array_elements(p_attempts) with ordinality e(j,ord) cross join lateral jsonb_to_record(e.j) x(question_id uuid,chosen smallint,retest boolean)) select 1 from a r where coalesce(r.retest,false) and not exists(select 1 from a f join public.mo_questions q on q.id=f.question_id and q.user_id=v_uid and q.retired_at is null where f.question_id=r.question_id and not coalesce(f.retest,false) and f.ord<r.ord and f.chosen<>q.gab)) then raise exception 'Contra-ataque sem erro inicial correspondente'; end if;
 insert into public.mo_attempts (user_id, block_id, question_id, subject, chosen, ok, conf, how, cmd_ok, cause, why, hit_how, belief, rule, struck, secs, diag, tag, p_k, p_f, p_g, retest, created_at) select v_uid, p_block, a.question_id, q.subject, a.chosen, (a.chosen = q.gab), a.conf, a.how, a.cmd_ok, a.cause, a.why, a.hit_how, a.belief, a.rule, coalesce(a.struck, ''), a.secs, a.diag, q.tag, a.p_k, a.p_f, a.p_g, coalesce(a.retest, false), clock_timestamp() + (e.ord * interval '1 millisecond') from jsonb_array_elements(p_attempts) with ordinality as e(x, ord) cross join lateral jsonb_to_record(e.x) as a(question_id uuid, chosen smallint, conf text, how text, cmd_ok boolean, cause text, why text, hit_how text, belief text, rule text, struck text, secs integer, diag text, p_k real, p_f real, p_g real, retest boolean) join public.mo_questions q on q.id = a.question_id and q.user_id = v_uid and q.retired_at is null; get diagnostics v_n = row_count; if v_n <> jsonb_array_length(p_attempts) then raise exception 'Questão inexistente no bloco'; end if;  select coalesce(min(t.step) filter (where not t.completed), count(*)::int) into v_step from (select split_part(x->>'key','-',2)::int as step, bool_or(x->>'kind' <> 'void') as completed from jsonb_array_elements(v_old) x where x->>'key' like 'mco-%' group by 1) t; select s.subject into v_target from (select distinct t.subject from public.mo_attempts t where t.user_id = v_uid and t.block_id = p_block) s where public.mo_mco_transition_core(v_old, (select coalesce(jsonb_agg(x order by o),'[]'::jsonb) from jsonb_array_elements(v_old) with ordinality t(x,o) where not (x->>'kind'='void' and x->>'key' like 'mco-'||v_step||'-%')) || jsonb_build_array(jsonb_build_object('key','mco-'||v_step||'-'||substr(s.subject,2)||'-quiz-'||replace(p_block::text,'-',''),'subject',s.subject,'kind','quiz','date',to_char(p_date,'YYYY-MM-DD'),'r',1,'a',0,'e',0,'cycleStep',v_step))) limit 1; select jsonb_agg(jsonb_build_object('key', case when s.subject = v_target then 'mco-'||v_step||'-'||substr(s.subject,2)||'-quiz-'||replace(p_block::text,'-','') else 'oq-' || replace(p_block::text, '-', '') || '-' || substr(s.subject, 2) end, 'subject', s.subject, 'kind', 'quiz', 'date', to_char(p_date, 'YYYY-MM-DD'), 'r', 1, 'a', s.a, 'e', s.e) || case when s.subject = v_target then jsonb_build_object('cycleStep', v_step) else '{}'::jsonb end) into v_new from (select t.subject, (count(*) filter (where t.ok))::int as a, (count(*) filter (where not t.ok))::int as e from public.mo_attempts t where t.user_id = v_uid and t.block_id = p_block group by t.subject) s; if v_new is null then return 0; end if; update public.mo_state set version = version + 1, records = (select coalesce(jsonb_agg(x order by o),'[]'::jsonb) from jsonb_array_elements(records) with ordinality t(x,o) where not (v_target is not null and x->>'kind'='void' and x->>'key' like 'mco-'||v_step||'-%')) || v_new where user_id = v_uid; if not found then raise exception 'Estado do motor não encontrado'; end if; return jsonb_array_length(v_new); end; $function$;
