CREATE OR REPLACE VIEW public.mo_reforco_necessidade WITH (security_invoker=true) AS  WITH ult AS (
         SELECT DISTINCT ON (a.user_id, a.question_id) a.user_id,
            a.question_id,
            a.ok,
            a.diag,
            a.created_at
           FROM mo_attempts a
          WHERE NOT a.retest
          ORDER BY a.user_id, a.question_id, a.created_at DESC
        ), fragil AS (
         SELECT u.user_id,
            q.subject,
            q.tag,
            u.created_at
           FROM ult u
             JOIN mo_questions q ON q.id = u.question_id
          WHERE u.ok AND u.diag = 'Acerto frágil'::text AND q.tag IS NOT NULL
        ), fragil_pend AS (
         SELECT f.user_id,
            f.subject,
            f.tag
           FROM fragil f
          WHERE NOT (EXISTS ( SELECT 1
                   FROM mo_attempts a
                     JOIN mo_questions r ON r.id = a.question_id
                  WHERE a.user_id = f.user_id AND r.banco = 'reforco'::text AND r.subject = f.subject AND r.tag = f.tag AND a.ok AND NOT a.retest AND (a.belief IS NULL OR a.belief NOT LIKE '{"v":2,%' OR a.diag = 'Domínio') AND a.created_at > f.created_at))
        ), vul AS (
         SELECT a.user_id,
            a.subject,
            a.tag,
            count(*) AS total,
            count(*) FILTER (WHERE a.diag <> 'Domínio'::text) AS falhas,
            max(a.created_at) FILTER (WHERE a.diag <> 'Domínio'::text) AS ultima
           FROM mo_attempts a
          WHERE a.tag IS NOT NULL AND NOT a.retest
          GROUP BY a.user_id, a.subject, a.tag
        ), vul_pend AS (
         SELECT v.user_id,
            v.subject,
            v.tag
           FROM vul v
          WHERE v.falhas >= 2 AND (v.falhas * 2) >= v.total AND NOT (EXISTS ( SELECT 1
                   FROM mo_attempts a
                     JOIN mo_questions r ON r.id = a.question_id
                  WHERE a.user_id = v.user_id AND r.banco = 'reforco'::text AND r.subject = v.subject AND r.tag = v.tag AND a.ok AND NOT a.retest AND (a.belief IS NULL OR a.belief NOT LIKE '{"v":2,%' OR a.diag = 'Domínio') AND a.created_at > v.ultima))
        )
 SELECT user_id,
    subject,
    tag,
    count(*)::integer AS necessidades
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
          WHERE NOT a.retest
          ORDER BY a.user_id, a.question_id, a.created_at DESC
        ), ent AS (
         SELECT a.user_id,
            a.question_id,
            min(a.created_at) FILTER (WHERE NOT a.ok) AS entrou
           FROM mo_attempts a
          WHERE NOT a.retest
          GROUP BY a.user_id, a.question_id
        ), cnt AS (
         SELECT a.user_id,
            a.question_id,
            count(*)::integer AS n_desde
           FROM mo_attempts a
             JOIN ent e_1 ON e_1.user_id = a.user_id AND e_1.question_id = a.question_id
          WHERE NOT a.retest AND e_1.entrou IS NOT NULL AND a.created_at >= e_1.entrou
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
   FROM ult u
     JOIN ent e ON e.user_id = u.user_id AND e.question_id = u.question_id
     JOIN cnt c ON c.user_id = u.user_id AND c.question_id = u.question_id
     JOIN mo_questions q ON q.id = u.question_id
  WHERE e.entrou IS NOT NULL AND NOT (u.ok AND u.conf = 'certeza'::text AND u.p_k >= 0.95::double precision AND (u.belief IS NULL OR u.belief NOT LIKE '{"v":2,%' OR u.diag = 'Domínio'));