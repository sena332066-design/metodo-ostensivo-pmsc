-- Correção da estrutura da Lei 12.037/2009, conforme texto oficial da Câmara: último artigo 9º.
update public.nexus_fontes_v1 set last_article=9,min_articles=9 where cod='LE-10' and last_article=10;
