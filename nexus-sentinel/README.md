# Nexus Sentinel 0.4 — LI-01
Escopo exclusivo: Estatuto da PMSC, fonte compilada oficial ALESC.
Agendamento: diariamente 12:17 UTC (09:17 Brasília, sem garantia de pontualidade).
O workflow usa OIDC assinado pelo GitHub, audience exclusiva, repositório e branch main e workflow_ref exatos. A Edge Function nexus-sentinel-ingest autentica o token e invoca a função transacional de registro usando credencial do ambiente de servidor. Nenhuma chave administrativa no GitHub ou navegador. Dados de falha não substituem a baseline. Coleta exige duas leituras iguais e validação da estrutura; hash não comprova vigência. Consultas repetidas têm chave derivada do run_id e run_attempt. Sem expansão a outras fontes, sem decisões jurídicas automáticas.
A interface é somente leitura. Uma nova consulta deve ser confirmada no banco antes de declarar o ciclo ponta a ponta validado. GitHub Actions pode atrasar ou desativar agendas em repositórios públicos inativos; conferir histórico e última consulta.
