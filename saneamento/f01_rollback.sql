-- Desativar proteções novas sem apagar registros históricos de recuperação.
DROP TRIGGER mo_lesson_tombstone ON public.mo_lessons;
DROP FUNCTION mo_private.mo_lesson_tombstone();
-- mo_lesson_tombstones permanece como histórico privado.
DROP TRIGGER mo_game_after_state ON public.mo_state;
DROP FUNCTION mo_private.mo_game_after_state();
CREATE OR REPLACE FUNCTION mo_private.mo_game_recalc(p_user uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$ declare v uuid := coalesce(p_user, auth.uid()); rd record; prev date; st int := 0; best int := 0; grace date; gap int; hoje date := (now() at time zone 'America/Sao_Paulo')::date; xp_total int; nb int; cq int; nm int; th int; begin if auth.uid() is null or not public.mo_is_owner() or v is distinct from auth.uid() then raise exception 'usuario invalido' using errcode='42501'; end if; create temp table pg_temp._g on commit drop as with a as (select t.block_id, t.created_at, t.ok, t.secs, t.subject, t.retest, q.banco, (t.created_at = min(t.created_at) over (partition by t.question_id)) as novo, row_number() over (partition by t.block_id order by t.created_at, t.question_id) rn from public.mo_attempts t left join public.mo_questions q on q.id = t.question_id where t.user_id = v), m as (select *, sum((not ok)::int) over (partition by block_id order by rn) miss from a), r as (select *, row_number() over (partition by block_id, miss order by rn) rk from m), p as (select *, case when ok then (case when miss = 0 then rk - 1 else rk - 2 end) end prior from r), blk as (select block_id, min(subject) subject, (min(created_at) at time zone 'America/Sao_Paulo')::date dia, min(created_at) ini, count(*)::int answers, (count(*) filter (where ok))::int correct, (count(*) filter (where not retest))::int fn, (count(*) filter (where ok and not retest))::int fok, coalesce(max(case when ok and not retest then prior + 1 end), 0)::int maxc, bool_or(banco = 'principal' and novo) normal from p group by block_id) select block_id, case when normal then 'bateria' else 'revisao' end kind, subject, dia, ini, answers, correct, round(100.0 * correct / answers, 1) pct, case when normal then 6 * fok + 3 * (correct - fok) else 0 end base, case when normal and fn >= 5 and fok = fn then least(20, 2 * (fn - 4)) else 0 end combo, case when normal then maxc else 0 end maxc, case when normal and answers >= 10 and 100.0 * correct / answers >= 95 then 30 when normal and answers >= 10 and 100.0 * correct / answers >= 90 then 15 else 0 end prec, case when normal and 100.0 * correct / answers >= 95 then (case when abs(hashtext(block_id::text)) % 100 < 70 then 'xp' when abs(hashtext(block_id::text)) % 100 < 95 then 'selo' else 'raro' end) end box, case when normal and 100.0 * correct / answers >= 95 and abs(hashtext(block_id::text)) % 100 < 70 then 15 + abs(hashtext(block_id::text || 'x')) % 16 else 0 end box_xp from blk; create temp table pg_temp._c on commit drop as select (e->>'cycleStep')::int step, min((e->>'date')::date) cd from public.mo_state s, jsonb_array_elements(s.records) e where s.user_id = v and e->>'key' like 'mco-%' and e->>'cycleStep' is not null group by 1; create temp table pg_temp._t on commit drop as select (e->>'subject') sj, (e->>'date')::date d, least(sum((e->>'r')::int), 3)::int n from public.mo_state s, jsonb_array_elements(s.records) e where s.user_id = v and e->>'kind' = 'rev' group by 1, 2; select coalesce(sum(n), 0)::int * 25 into th from pg_temp._t; insert into public.mo_game_events (user_id, block_id, kind, subject, day, answers, correct, pct, base, combo, max_combo, started_at, prec, box, box_xp, xp) select v, block_id, kind, subject, dia, answers, correct, pct, base, combo, maxc, ini, prec, box, box_xp, case when kind = 'bateria' then base + combo + prec + box_xp else 3 * correct end from pg_temp._g on conflict (user_id, block_id) do update set kind = excluded.kind, subject = excluded.subject, day = excluded.day, answers = excluded.answers, correct = excluded.correct, pct = excluded.pct, base = excluded.base, combo = excluded.combo, max_combo = excluded.max_combo, started_at = excluded.started_at, prec = excluded.prec, box = excluded.box, box_xp = excluded.box_xp, xp = excluded.xp; delete from public.mo_game_events e where e.user_id = v and not exists (select 1 from pg_temp._g g where g.block_id = e.block_id); select count(*) into cq from pg_temp._c; for rd in select x as day from (select day as x from public.mo_game_events where user_id = v union select cd from pg_temp._c union select d from pg_temp._t) t where x is not null group by x order by x loop if prev is null then st := 1; else gap := rd.day - prev; if gap = 1 then st := st + 1; elsif gap = 2 and (grace is null or rd.day - grace >= 7) then st := st + 1; grace := rd.day; else st := 1; end if; end if; best := greatest(best, st); prev := rd.day; end loop; if prev is null then st := 0; elsif hoje - prev <= 1 then null; elsif hoje - prev = 2 and (grace is null or hoje - grace >= 7) then null; else st := 0; end if; select coalesce(sum(xp), 0), count(*) into xp_total, nb from public.mo_game_events where user_id = v; insert into public.mo_game_state (user_id, xp, streak, best_streak, last_day, conquest_xp, steps_done, theory_xp, updated_at) values (v, xp_total + cq * 80 + th, st, best, prev, cq * 80, cq, th, now()) on conflict (user_id) do update set xp = excluded.xp, streak = excluded.streak, best_streak = excluded.best_streak, last_day = excluded.last_day, conquest_xp = excluded.conquest_xp, steps_done = excluded.steps_done, theory_xp = excluded.theory_xp, updated_at = now(); delete from public.mo_game_medals where user_id = v; insert into public.mo_game_medals (user_id, medal, tier, earned_on) select v, 'primeira', 'bronze', min(day) from public.mo_game_events where user_id = v and kind = 'bateria' having count(*) > 0 union all select v, 'combo8', 'prata', min(day) from public.mo_game_events where user_id = v and max_combo >= 8 having count(*) > 0 union all select v, 'p95x3', 'ouro', min(day) from (select day, count(*) over w c, sum((pct >= 95)::int) over w k from public.mo_game_events where user_id = v and kind = 'bateria' window w as (order by started_at rows between 2 preceding and current row)) s where c = 3 and k = 3 having count(*) > 0 union all select v, 'dias7', 'bronze', hoje where best >= 7 union all select v, 'etapa', 'ouro', min(cd) from pg_temp._c having count(*) > 0; select count(*) into nm from public.mo_game_medals where user_id = v; return jsonb_build_object('xp', xp_total + cq * 80 + th, 'xp_blocos', xp_total, 'xp_conquista', cq * 80, 'xp_teoria', th, 'etapas', cq, 'blocos', nb, 'streak', st, 'melhor_sequencia', best, 'ultimo_dia', prev, 'selos', nm); end $function$;
CREATE OR REPLACE VIEW public.mo_reforco_necessidade WITH (security_invoker=true) AS WITH ult AS (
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
                  WHERE a.user_id = f.user_id AND r.banco = 'reforco'::text AND r.subject = f.subject AND r.tag = f.tag AND a.created_at > f.created_at))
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
                  WHERE a.user_id = v.user_id AND r.banco = 'reforco'::text AND r.subject = v.subject AND r.tag = v.tag AND a.created_at > v.ultima))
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
DROP TRIGGER oro_guard ON public.oro_progress;
DROP FUNCTION mo_private.oro_guard();
-- catálogo privado preservado; nenhuma leitura excluída.
-- Rollback de esquema; não restaurar dados ou redefinir versão.
CREATE OR REPLACE FUNCTION public.mo_homologar_bloco(p_block uuid, p_attempts jsonb, p_date date DEFAULT CURRENT_DATE)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$ declare v_uid uuid := (select auth.uid()); v_new jsonb; v_n integer; v_old jsonb; v_step integer; v_target text; begin if v_uid is null or not public.mo_is_owner() then raise exception 'Acesso negado'; end if; if jsonb_typeof(p_attempts) is distinct from 'array' or jsonb_array_length(p_attempts) not between 1 and 200 then raise exception 'Bloco inválido'; end if; insert into public.mo_attempts (user_id, block_id, question_id, subject, chosen, ok, conf, how, cmd_ok, cause, why, hit_how, belief, rule, struck, secs, diag, tag, p_k, p_f, p_g, retest, created_at) select v_uid, p_block, a.question_id, q.subject, a.chosen, (a.chosen = q.gab), a.conf, a.how, a.cmd_ok, a.cause, a.why, a.hit_how, a.belief, a.rule, coalesce(a.struck, ''), a.secs, a.diag, q.tag, a.p_k, a.p_f, a.p_g, coalesce(a.retest, false), clock_timestamp() + (e.ord * interval '1 millisecond') from jsonb_array_elements(p_attempts) with ordinality as e(x, ord) cross join lateral jsonb_to_record(e.x) as a(question_id uuid, chosen smallint, conf text, how text, cmd_ok boolean, cause text, why text, hit_how text, belief text, rule text, struck text, secs integer, diag text, p_k real, p_f real, p_g real, retest boolean) join public.mo_questions q on q.id = a.question_id and q.user_id = v_uid; get diagnostics v_n = row_count; if v_n <> jsonb_array_length(p_attempts) then raise exception 'Questão inexistente no bloco'; end if; select records into v_old from public.mo_state where user_id = v_uid; if v_old is null then raise exception 'Estado do motor não encontrado'; end if; select coalesce(min(t.step) filter (where not t.completed), count(*)::int) into v_step from (select split_part(x->>'key','-',2)::int as step, bool_or(x->>'kind' <> 'void') as completed from jsonb_array_elements(v_old) x where x->>'key' like 'mco-%' group by 1) t; select s.subject into v_target from (select distinct t.subject from public.mo_attempts t where t.user_id = v_uid and t.block_id = p_block) s where public.mo_mco_transition_core(v_old, (select coalesce(jsonb_agg(x order by o),'[]'::jsonb) from jsonb_array_elements(v_old) with ordinality t(x,o) where not (x->>'kind'='void' and x->>'key' like 'mco-'||v_step||'-%')) || jsonb_build_array(jsonb_build_object('key','mco-'||v_step||'-'||substr(s.subject,2)||'-quiz-'||replace(p_block::text,'-',''),'subject',s.subject,'kind','quiz','date',to_char(p_date,'YYYY-MM-DD'),'r',1,'a',0,'e',0,'cycleStep',v_step))) limit 1; select jsonb_agg(jsonb_build_object('key', case when s.subject = v_target then 'mco-'||v_step||'-'||substr(s.subject,2)||'-quiz-'||replace(p_block::text,'-','') else 'oq-' || replace(p_block::text, '-', '') || '-' || substr(s.subject, 2) end, 'subject', s.subject, 'kind', 'quiz', 'date', to_char(p_date, 'YYYY-MM-DD'), 'r', 1, 'a', s.a, 'e', s.e) || case when s.subject = v_target then jsonb_build_object('cycleStep', v_step) else '{}'::jsonb end) into v_new from (select t.subject, (count(*) filter (where t.ok))::int as a, (count(*) filter (where not t.ok))::int as e from public.mo_attempts t where t.user_id = v_uid and t.block_id = p_block group by t.subject) s; if v_new is null then return 0; end if; update public.mo_state set version = version + 1, records = (select coalesce(jsonb_agg(x order by o),'[]'::jsonb) from jsonb_array_elements(records) with ordinality t(x,o) where not (v_target is not null and x->>'kind'='void' and x->>'key' like 'mco-'||v_step||'-%')) || v_new where user_id = v_uid; if not found then raise exception 'Estado do motor não encontrado'; end if; return jsonb_array_length(v_new); end; $function$;
GRANT INSERT ON public.mo_attempts TO authenticated;
DROP TRIGGER mo_oq_link_guard ON public.mo_state;
DROP FUNCTION mo_private.mo_oq_link_guard();
DROP FUNCTION mo_private.mo_homologar_bloco(uuid,jsonb,date);

-- Restabelecer política e grants de ORO anteriores. Não reabrir privilégios administrativos desnecessários.
ALTER POLICY oro_progress_select ON public.oro_progress USING (user_id=(select auth.uid()));
ALTER POLICY oro_progress_insert ON public.oro_progress WITH CHECK (user_id=(select auth.uid()));
REVOKE SELECT,INSERT ON public.oro_progress FROM authenticated;
