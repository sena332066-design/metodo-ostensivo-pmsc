# OCO — Otimização NC e QO
28/12/2026. Base oficial 099170751b133730ea743320345ad8bbf531c6ba. Candidata 50a5b0a1ea095f808808ecae8f69c27b8817bfb3, branch oco-otimizacao, run 52276669488 job 161666514082 concluído com sucesso.
## Intervenções
- Compactação sem perdas de mo-nc-catalog.js (JSON serializado, ordem e conteúdo idênticos). 180/180 entradas, zero diferenças, SHA-256 da serialização avaliada e3a851acaba9292363568eab042c517eae5d33eeef373dc74fada91823318e82. mo-tac.js preservado byte a byte. Nenhum novo conteúdo, diagnóstico ou algoritmo.
- mapa.js: refreshLong() integrado ao Promise.all de leituras independentes na inicialização; paint() continua após conclusão das leituras; validação de paginação e tratamento de erro preservados. Duas substituições literais, sem alterar funções do motor.
- Versionamento de cache mapa.html, ostensivas.html, nav-embed.js e index.html. Seis arquivos de produção alterados, 130/136 arquivos runtime idênticos antes da integração.
## Medições
| Representação | Antes (bytes) | Depois (bytes) | Economia |
|---|---:|---:|---:|
| Fonte | 171456 | 134316 | 37140 (21,66%) |
| Gzip nível 9 | 24207 | 23420 | 787 (3,25%) |
| Brotli qualidade 11 | 20653 | 20241 | 412 (2,00%) |
Compressões locais; não medem transferência real Pages/CDN.
NC: 12 sessões Chromium isoladas, 6 pares (três por largura 390 e 1280), mock sem rede de produção, 546 metadados fictícios, atraso 180 ms por página, tentativas e retenção vazias. Início da leitura de retenção antes: 370–371 ms depois da consulta de questões; depois: 0 ms (arredondado). Abertura completa aferida via espera do seletor: antes 893/859/858/856/859/855 ms; depois 871/865/852/847/855/851 ms. Medianas 858,5 vs 853,5 ms, diferença de 5 ms (0,58%); não demonstra ganho perceptível nem estatisticamente robusto. A espera pelo seletor é uma limitação da resolução do benchmark. Paralelismo comprovado, aceleração em produção não aferida. Não alegar redução de 21,66% do tempo de carregamento.
## Homologação
OCO_CATALOG_PASS; NC_COVERAGE_PASS 8; LAB_BUILD_PASS 37 arquivos; OCO_NC_PERF_PASS 66 verificações (seis módulos comparados em cada sessão, paginação, ordem das consultas, zero escrita, cardinalidade, sem exceções); PTH_PASS 134 QO e 176 laboratório. Total 384 verificações numeradas de cobertura/NC/QO, mais equivalência integral do catálogo e build isolado. Não certifica todo o MO, fluxo com respostas reais, aparelho físico, carga simultânea real ou novo Lighthouse. Testes permanecem na branch de homologação. Integração seletiva dos seis blobs aprovados à main. Não houve acesso nem escrita no Supabase nesta operação. Nenhum custo novo. Próximos: verificar Pages, sincronizar PTH e consolidar R80. Semgrep parcial, ALESC pendente; expansão Nexus e produção de questões suspensas.
