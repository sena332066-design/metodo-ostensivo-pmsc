# OCO Fase 04 — Auditoria de produto
Data 28/12/2026. Referência oficial ff320bbd7cfb045c87b1cfc9c2ed69a752f94fd3. Inventário funcional por 26 grupos de capacidades (não contagem de todos os botões ou funções JS). Auditoria de código, contratos de dados e evidências operacionais existentes; sem nova execução integral de testes ou telemetria. Não inferir uso de logs inexistentes ou estado local do navegador. Nenhum resultado pessoal de estudo é incluído neste documento público. As decisões são recomendações; nenhuma funcionalidade foi removida, e nenhuma alteração pedagógica autorizada implicitamente.

| ID | Capacidade | Evidência técnica | Recomendação | Condição |
|---|---|---|---|---|
| 01 | Autenticação e sessão | config.js; app.js; mo_owner | Manter | Acesso privado, RLS; não afrouxar autorização. |
| 02 | Ciclo de estudos | mo-cycle-core.js; mo_state | Manter | Preservar seleção, transições e contabilidade. |
| 03 | Órbita e transferência neural | app.js; neural-transfer.js; ciclo-orbital.css | Melhorar | Centralizar preferências de movimento; validar aparelho. |
| 04 | Registro manual de atividades | app.js; mo_state | Manter | Preservar lançamentos externos e antiduplicidade. |
| 05 | Base e pesquisa curricular | base.js; mo-search-core.js | Manter | 179 IDs; manter contratos da refatoração. |
| 06 | Desempenho e indicadores | app.js; perf-fx.js | Melhorar | Distinguir resumo operacional de análises profundas. |
| 07 | Patrimônio histórico | app.js; mo_history | Manter | Separação da base atual. |
| 08 | Aulas nativas | aulas-nativas.js; mo_aulas_nativas | Manter | PLO-001, versionamento, leitura sem XP automático. |
| 09 | Materiais PDF | pdf-reader.js; mo_lessons | Unificar | Entrada de materiais única, manter leitor especializado. |
| 10 | Questões Ostensivas | ostensivas.js; mo_homologar_bloco | Manter | Não gerar questões novas. |
| 11 | Investigação MIC | mo-mic.js; ostensivas.js | Melhorar | Menos fricção, preservar evidências e etapas essenciais; validar regra antes de alterar. |
| 12 | TAC | mo-tac.js; mo-nc-core.js | Melhorar | Manter limites e critérios; ergonomia sem alterar recuperação. |
| 13 | Banco de Recuperação | mo_recuperacao; ostensivas.js | Manter | Preservar erros e histórico. |
| 14 | Banco de Reforço | mo_reforco_necessidade; mo_reforco_pendente | Melhorar | Comunicar falta de itens; não produzir automaticamente. |
| 15 | Retestes | mo_attempts.retest; ostensivas.js | Manter | Precisão e recuperação separadas. |
| 16 | Retenção longitudinal | mo_nc_retention_queue; mo_nc_answer | Melhorar | Aferir uso real, avisos e agenda; não duplicar contabilização. |
| 17 | Núcleo Cognitivo | mapa.js; mo-nc-long.js | Melhorar | Resumo técnico inicial e detalhamento sob demanda. |
| 18 | Graduações e gamificação | gamificacao.js; mo_game_state | Manter | XP e medalhas, sem modificar regras. |
| 19 | Vigilância normativa Nexus | nexus.js; nexus-sentinel; nexus_status_geral | Melhorar | Prioridade P0: recuperação das fontes existentes; varredura parcial não significa ausência de alterações. |
| 20 | Radar legislativo Nexus | nexus-legislativo.js; command_worker.py | Melhorar | P0: execução 52241709268 falhou nas três fontes; diagnosticar conectividade, não expandir escopo. |
| 21 | Radar jurisprudencial | nexus-juris.js; nexus_juris_painel | Manter | Escopo STJ qualificados; monitorar cron; cobertura parcial explicitada. |
| 22 | Configurações | app.js; R78 em pth-homologacao | Melhorar | Rebase seletivo e homologação da central; R78 teste anterior aprovado não equivale à integração atual. |
| 23 | Painéis recolhíveis | mo-fold.js; nexus-calmo.js | Unificar | Contrato comum de acessibilidade e persistência, preservar preferências locais. |
| 24 | Navegação e páginas embutidas | nav-embed.js; app.js | Melhorar | Rever cache, ciclos de vida e observadores de iframe. |
| 25 | Redação Ostensiva | oro.js; oro-matriz.js; oro-catalogo.js | Manter | Stand by; 10 módulos planejados e uma aula catalogada; progresso local não inferível pela tabela oro_progress. Fora da operação pedagógica atual. |
| 26 | Inteligência de Erros | moErrorCard; home-sem-erros.js; mapa.js | Unificar | Avaliar integração dos alertas ao NC, sem retirar cartão ou mudar limiares sem aprovação. |

## Resultado
12 manter, 11 melhorar, 3 unificar, 0 remoções funcionais aprovadas. Agrupamentos de responsabilidade, não motores novos. A ausência de uso medido não autoriza remoção. As melhorias de UX e regras pedagógicas requerem aprovação conforme roadmap.
## Priorização
P0 — restabelecer a vigilância existente do Nexus. A consulta do banco registrou última varredura parcial 22/31 válidas, 9 falhas em fontes institucionais. Run 52241709268: COMMAND_IDLE, três falhas de radar legislativo (URLError); última referência válida preservada. Não atribuir causa definitiva sem diagnóstico. Isto é manutenção corretiva, não expansão NEXUS Integral.
P1 — integrar central R78 após rebase seletivo e atualizar laboratório PTH, confrontando dependências refatoradas. Suite R78 run 52195402426 concluída com sucesso na branch antiga; main ainda usa diálogo mínimo. Pages do saneamento run 52241330176 concluído.
P2 — simplificar NC, fluxo MIC/TAC, indicadores e acesso a materiais; preservar contratos e pedir aprovação antes de mudanças funcionais. Auditar carregamento de scripts e 57 avisos históricos innerHTML, seletores sobrepostos, ferramentas de auditoria pendentes (Semgrep, Lighthouse, Knip), sem supressão automática. Revisar artefatos HTML de protótipo e remendos de rótulos inativos; candidatos a arquivamento, não exclusão. Centralizar mecanismos de recolhimento somente com migração segura das chaves existentes.
P3 — validar aparelho físico, consolidar Caixa-Preta e obter decisão do proprietário sobre retomada da expansão NEXUS Integral. Produção de questões suspensa. ORO stand by.
## Limites
Não há medição de uso por clique, tempo de sessão ou preferência local. Contagens de uso observadas no banco são separadas dos dados locais e não publicadas no repositório. Não se certifica cobertura total de jurisprudência, segurança ou acessibilidade. As quatro frentes OCO receberam entregas no escopo inicial; não se declara dívida técnica zerada. Registro somente documental, sem escrita no Supabase ou alterações no aplicativo.