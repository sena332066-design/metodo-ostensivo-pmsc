# Diretriz de consolidação do Método Ostensivo
Determinação do proprietário — 27/12/2026 (horário de Brasília).
## Prioridades vigentes
Suspender a expansão do NEXUS Integral até concluir a operação de consolidação abaixo. Preservar as coletas de legislação já operacionais e a vigilância de precedentes qualificados do STJ (workflow diário previsto 11h43 BRT, primeira execução oficial por push aprovada, commit d64707c4f37bf481f1383180574cb5b0a8a87d6f). Não desativar serviços existentes.
1. Design System: consolidar o Sistema de Design Ostensivo (SDO/PVO) existente, inclusive os tokens CSS e a biblioteca Figma existente; inventariar estilos e componentes reais, unificar botões, cores, fontes, espaçamento, estados, foco, alvos de toque e responsividade. Preservar a identidade laranja/azul-petróleo e o visual aprovado. Não criar biblioteca concorrente.
2. Refatoração de código: mapear dependências, responsabilidades e contratos; separar lógica, apresentação e acesso a dados quando necessário; eliminar duplicações comprovadas; manter comportamento, interface e resultados. Testar regressões antes de integrar.
3. Limpeza de débito técnico: identificar soluções provisórias, CSS sobreposto, exceções por tela, código morto, inconsistências de estado, cache, falhas de manutenção e segurança. Priorizar por risco e impacto. Não remover elementos apenas por parecerem redundantes. Preservar dados, versões e reversibilidade.
4. Auditoria de produto: inventariar todas as funcionalidades e respectivos motores, dependências, evidências de uso, estado funcional e benefício; recomendar manter, melhorar, unificar ou descontinuar. Remoções funcionais, mudanças de regras pedagógicas e alterações relevantes de UX dependem de aprovação explícita. Fazer inventário preliminar antes da refatoração como proteção; conclusão decisória nesta etapa.
## Restrições transversais
Preservar 179 IDs, patrimônio V31, questões existentes e regras pedagógicas; produção de novas questões suspensa. Não criar motores desnecessários. Operações por entregas coerentes, evitar microversões sem benefício. Comparação visual e testes de navegador, contratos e dados; distinguir teste isolado de validação em aparelho. Não alegar homologação sem evidência. A central de configurações R78 continua pendente de homologação/integração; não presumir que está na main. Registrar alterações na próxima Caixa-Preta. Nenhuma intervenção funcional decorre deste documento.
## Backlog NEXUS Integral — suspenso
- Expansão regulamentar: CONTRAN, SENATRAN, ANPD e regulamentos pertinentes às 11 leis especiais.
- Expansão institucional: Constituição Estadual de SC, RPAD, ALESC, Diário Oficial e boletins PMSC.
- Qualificação de fontes STF e STM e integralidade de súmulas STJ; aprofundamento de impacto por artigo/ID; integração manual quando pertinente; verificar primeira execução pelo cron.
- Informática: documentação oficial e versões do edital.
Retomar somente após conclusão das quatro frentes de consolidação e determinação do proprietário.
## Próxima ação
Auditoria inicial do Design System existente, confrontando Figma, SDO/PVO e componentes efetivos do código; levantar também inventário preliminar funcional para proteger refatorações. Este registro não significa execução da auditoria ou alteração do produto.
