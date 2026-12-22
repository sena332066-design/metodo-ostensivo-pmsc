# Operação Saneamento Integral — candidata não publicada
Base: 8ee28c64a11670d88b043708db83f4c6f60924a9; preserva a alteração concorrente dos cantos da interface.
- F01/F02: proteção de OQ e paginação com contagem; teste transacional e simulação da candidata P0 anterior.
- F03: catálogo ORO e fase protegidos no servidor; cliente só confirma leitura carregada e captura identificadores.
- F04: critérios distintos explicitados; desempate determinístico. Sem fundir métricas.
- F05: normalização para evidência impossível; parâmetros heurísticos preservados. 9240 verificações matemáticas da função. 722 casos de aumento de k após erro, gap zero; calibração pendente.
- F06: resposta errada não baixa necessidade; critérios adicionais e lacunas de banco pendentes.
- F07: recálculo atômico no servidor e XP consultado pelo bloco; teste de concorrência/carga pendente.
- F08: metadados excluídos preservados em histórico privado; upload ambíguo não apaga objeto; recuperação integral de binário pendente.
- F09: cliente autenticado compartilhado por página; testes de sessão real pendentes.
- F10: tempo efetivo fila/coleta e pausa de polling em segundo plano; frequência e OIDC intactos. Disparo imediato seguro ainda não implementado.
Não aplicar em produção sem backup recuperável, teste de rollback, regressão e verificação de HEAD. Não publicar dados privados. Nenhuma mudança de metodologia aprovada por esta candidata.

Teste integrado: corrigida ausência de SELECT/INSERT em oro_progress, com RLS do proprietário e remoção de privilégios administrativos desnecessários. Testes SQL em transação com rollback, sem dados experimentais persistidos.

Validação adicional: 27/27 testes simulados do Nexus; migração seguida do rollback executada em transação revertida. Checkpoint privado de 25 tabelas e metadados Storage reconstruído e validado (26/26 hashes, 827 registros). Backup externo de binários e teste autenticado real ainda pendentes. Preservado sem-cantos.css nas páginas concorrentes. Gamificação autônoma passa a usar sessão do SDK.

Rebase adicional: preserva seis commits concorrentes, escala atual de XP (6/3, conquista 80, teoria 25), chave composta com retest, contra-ataque imediato e novos painéis Nexus. Patrimônio v19. Mapa mantém primeira resposta sem contra-ataque; OQ e gráfico incluem retestes nas baterias. Backup externo 1/4; sessão de navegador indisponível. Candidata não publicada.

Validação final: checkpoint V19, 879 registros, 26/26 hashes e reconstrução lógica. Teste de papéis titular, autenticado não titular e anon em transação aprovada. Regressões pós-rebase: recálculo de streak somente no dia seguinte/estado inexistente, sessão SDK compartilhada com feed Nexus, estado de indisponibilidade explícito. Carga 200 respostas e rejeição 201 em transação revertida; concorrência real não demonstrada; cópia externa 1/4 materiais e aparelho autenticado pendente. Nenhum objeto removido pela implantação.
