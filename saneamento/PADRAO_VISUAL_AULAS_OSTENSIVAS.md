# Padrão visual das Aulas Ostensivas — referência #001 e #007
Vigência: 27/12/2026. Determinação do proprietário: guardar e reutilizar este padrão nas próximas aulas. Complementa PVO-001/002; não revoga regras pedagógicas ou de integridade.
## Fonte técnica
Commit de referência: 06a25ad99ed249622eb75010e8f55e88886c255e.
- aulas-nativas.css (blob 0b2a24b8d73bd75fa2938aaff6060d19619ab811): estrutura do leitor e estilo editorial compartilhado.
- mo-estudo-visual.css (blob cccfaa8d10212c785516a7244856541d7686275c): acabamento final, com precedência na cascata.
- oro.css e aulas-nativas.js: componentes editoriais e leitor nativo existentes.
Os seletores de referência abrangem #001, #007 e #023. Ao publicar nova aula, incluir seu ID nas duas camadas ou adotar seletor compartilhado equivalente, após teste de regressão. Não criar CSS independente por aula nem aplicar globalmente sem auditoria.
## Identidade visual
Fundo azul-petróleo #072B35; superfícies #0B3C49 e #104957; teal #0F8B8D; bordas #43818B; texto #F3F5F7 e secundário #BED0D5. Laranja #F57C00 obrigatório como acento de cabeçalho e títulos H2; laranja claro #FFB74D na identificação, H3, síntese, foco e extremidade da barra de progresso. Não substituir a base azul por laranja.
## Layout e leitura
Cabeçalho vertical, identificação acima do título, largura integral, borda esquerda laranja de 4px; título editorial system-ui 23–32px, peso 750, sem stencil no leitor. Corpo 17px inicial, A−/A+ 14–26px, entrelinha 1,78, largura máxima 65ch. H2 1,2em com borda esquerda laranja de 3px e gradiente teal discreto. H3 em laranja claro, 0,9em. Cards explicativos com borda teal, raio 12px e sombra leve; síntese com borda superior laranja clara. Notas em texto secundário. Barra de leitura azul-laranja quando suportada pelo navegador. Botões com alvo mínimo de 44px e foco visível. Mobile em tela cheia, margem responsiva e área segura inferior.
## Ergonomia e produção
Leitura contínua, parágrafos claros, negrito seletivo, cards apenas quando úteis, sem excesso de efeitos; acabamento final desativa pulsação e animações de entrada do conteúdo. Respeitar prefers-reduced-motion. HTML sem scripts, reutilizar classes oro-reading-card, oro-reading-summary e oro-note; respeitar sanitização do leitor. Sem teto de caracteres para o corpo da aula, por determinação posterior do proprietário em 27/12/2026. Extensão conforme cobertura curricular, clareza e preservação cognitiva; evitar redundância e cortes artificiais. Dupla auditoria e fonte verificável. Abrir aula não contabiliza revisão, XP ou avanço. Preservar versões anteriores e PDF legado.
## Homologação e continuidade
Validar as duas camadas CSS, referência de cache no index.html, contraste, cabeçalho, leitura em 320/360/390px, controles de fonte, rolagem, cards e regressão do #007; confirmar implantação e teste físico antes de declarar homologação visual integral. O commit de referência está confirmado na main; a implantação pública e validação física do #001 ainda não estavam confirmadas no momento do registro. Incorporar esta diretriz na próxima Caixa-Preta e transferência R-TRF-001. Não incluir dados de desempenho privados.

## Adendo — revogação do limite editorial (27/12/2026)
Removidas no Supabase as restrições de máximo de 14.000 caracteres visíveis e 100.000 caracteres HTML em mo_aulas_nativas, mantendo mínimo técnico de 200 caracteres, título, integridade, RLS e versionamento. Esta determinação prevalece sobre referências históricas ao teto; não constitui meta de aulas longas. Aplicação inicial: #023. Não contabilizar produção como estudo realizado.

## R73 — candidato à homologação
O seletor compartilhado data-pvo=standard substitui os três IDs fixos no leitor nativo. Indicador de posição de rolagem não representa leitura comprovada, revisão ou XP. A escala de fonte mantém 14–26 px, com limite visível e tentativa de recarregar a aula sem sair do leitor. Não altera texto, versões das aulas, PDF original, registro patrimonial ou regras de ciclo. Homologação dependente de testes de navegador e inspeção física.

Retomada local R73: posição de rolagem por ID e versão; restauração automática na mesma versão, opção Início, versão nova começa no topo. Fonte 14–26 px; falhas de armazenamento não impedem leitura. Não sincroniza entre dispositivos e não é evidência de revisão, XP ou conclusão.
