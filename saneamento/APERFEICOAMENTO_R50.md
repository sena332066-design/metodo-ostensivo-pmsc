# Lote visual R50
Base 3dc1a9cb48c804e7a7df14bd7ad17489f66e1a88. Correção de menu por grade responsiva sem quebra interna de palavras; cabeçalho e relógio independentes; slogan em texto separado e logo com os mesmos contornos sem slogan (58 contornos inferiores removidos). Centro de Comando único, títulos militares e gradiente suave. Nexus ampliado sem alteração de motor. Arco laranja ornamental removido; anel turquesa com rotação SMIL; hover exclusivamente visual. Brasão opcional não aplicado: arquivo disponível não foi validado como reprodução oficial. Sem alterações no Supabase. Testes estáticos não equivalem a homologação renderizada.

Os cabeçalhos dos módulos QO, Mapa, Graduações e ORO também foram corrigidos na origem dos templates, não apenas ocultados. Relógio único persistente, sem recriar estrutura por segundo.

Nomenclatura Assuntos 179 diretamente no template principal. Gradiente de títulos com precedência explícita sobre a camada anterior. O título Nexus Normas é o nome da página, sem alterar o nome do personagem ou os identificadores internos.

## Regressão renderizada
Pacote implantado recuperado. Carregamento isolado no Chromium, com dados sintéticos, fontes remotas bloqueadas. Detectada herança de grid-auto-flow:column e gradiente animado anterior. Correção fixa fluxo por linhas e gradiente estático. Teste candidato: 320, 390, 768, 1024, 1280 px; 11 botões por resolução (55 verificações), sem corte de texto por largura, sem overflow horizontal de documento, sem erro JS; 9 planetas, anel de 36 s, título único e ausência do arco ornamental. Validação física e carregamento da fonte remota pendentes. Correção adicional necessária após a primeira implantação, sem alterações nos motores.
