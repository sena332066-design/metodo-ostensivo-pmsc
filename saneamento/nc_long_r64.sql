-- R64: additive, independent educational ledger, no mutation to regular records.
CREATE TABLE public.mo_nc_retention_items (
 source_id uuid NOT NULL, stage smallint NOT NULL CHECK(stage IN(1,3,7)), fp text NOT NULL CHECK(fp ~ '^[0-9a-f]{16}$'), qhash text NOT NULL CHECK(qhash ~ '^[0-9a-f]{32}$'),
 tac_id text, tac_gab smallint CHECK(tac_gab BETWEEN 0 AND 3), stem text NOT NULL, gab smallint NOT NULL CHECK(gab IN(0,1)), comment text NOT NULL, art text NOT NULL, PRIMARY KEY(source_id,stage)
);
CREATE TABLE public.mo_nc_retention_answers (
 user_id uuid NOT NULL, source_id uuid NOT NULL, origin_block uuid NOT NULL, stage smallint NOT NULL CHECK(stage IN(1,3,7)), chosen smallint NOT NULL CHECK(chosen IN(0,1,2)), ok boolean NOT NULL, answered_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,source_id,stage), FOREIGN KEY(source_id,stage) REFERENCES public.mo_nc_retention_items(source_id,stage)
);
ALTER TABLE public.mo_nc_retention_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mo_nc_retention_answers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mo_nc_retention_items, public.mo_nc_retention_answers FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.mo_nc_retention_items,public.mo_nc_retention_answers TO authenticated;
CREATE POLICY nc_items_read ON public.mo_nc_retention_items FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.mo_owner WHERE user_id=(SELECT auth.uid())));
CREATE POLICY nc_answers_read ON public.mo_nc_retention_answers FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()) AND EXISTS(SELECT 1 FROM public.mo_owner WHERE user_id=(SELECT auth.uid())));
INSERT INTO public.mo_nc_retention_items(source_id,stage,fp,qhash,stem,gab,comment,art) VALUES
('407df16e-4073-492f-bf3f-9bf05bf1f39d'::uuid,1,'c34d971c2c5869a8','5ebf9cea81f3362f8156cd5b575e6cac','A intenção de produzir o resultado não dispensa a comprovação da contribuição causal para atribuí-lo como consumado.',1,'Dolo e nexo causal são requisitos distintos.','CP, art. 13, § 1º; 14'),
('407df16e-4073-492f-bf3f-9bf05bf1f39d'::uuid,3,'c34d971c2c5869a8','5ebf9cea81f3362f8156cd5b575e6cac','Uma causa relativamente independente superveniente que produz por si o resultado não apaga automaticamente os atos anteriores puníveis.',1,'Art. 13, § 1º, preserva os fatos anteriores.','CP, art. 13, § 1º; 14'),
('407df16e-4073-492f-bf3f-9bf05bf1f39d'::uuid,7,'c34d971c2c5869a8','5ebf9cea81f3362f8156cd5b575e6cac','A exclusão da consumação imputável pode coexistir com tentativa idônea, se presentes seus requisitos.',1,'Arts. 13 e 14 distinguem resultado e atos executórios.','CP, art. 13, § 1º; 14'),
('be8a33ef-4303-447e-8838-8e22fa72cc47'::uuid,1,'5021cec0511e356e','d4a6e40e97861f1edf155184c1b03243','Quem assumiu efetivamente a proteção de terceiro pode ter dever de garantia, mesmo sem contrato escrito.',1,'Art. 13, § 2º, b.','CP, art. 13, § 2º; 18'),
('be8a33ef-4303-447e-8838-8e22fa72cc47'::uuid,3,'5021cec0511e356e','d4a6e40e97861f1edf155184c1b03243','Prever o resultado e confiar sinceramente que ele não ocorrerá equivale necessariamente a assumir seu risco.',0,'Confiança na evitação é compatível com culpa consciente.','CP, art. 13, § 2º; 18'),
('be8a33ef-4303-447e-8838-8e22fa72cc47'::uuid,7,'5021cec0511e356e','d4a6e40e97861f1edf155184c1b03243','O garantidor que podia agir deve ter o elemento subjetivo examinado para imputação do resultado.',1,'Dever e possibilidade não substituem dolo ou culpa.','CP, art. 13, § 2º; 18'),
('394c8c8c-4eb7-4c34-a204-20611de7d10c'::uuid,1,'5f8e47204f899786','24625c5eb680737a4c9030ed772b409e','O agente que esgotou a execução e apenas tentou impedir o resultado, evitado por causa externa, obtém necessariamente o benefício do art. 15.',0,'Arrependimento eficaz exige impedimento voluntário efetivo.','CP, art. 14 e 15'),
('394c8c8c-4eb7-4c34-a204-20611de7d10c'::uuid,3,'5f8e47204f899786','24625c5eb680737a4c9030ed772b409e','A intervenção independente que impede o resultado configura arrependimento eficaz sempre que o agente tenha manifestado intenção de impedir o resultado.',0,'A intenção sem eficácia não satisfaz o art. 15.','CP, art. 14 e 15'),
('394c8c8c-4eb7-4c34-a204-20611de7d10c'::uuid,7,'5f8e47204f899786','24625c5eb680737a4c9030ed772b409e','A vontade posterior de impedir o resultado basta ao arrependimento eficaz, ainda que não contribua para impedi-lo.',0,'Exige-se eficácia da conduta impeditiva.','CP, art. 14 e 15'),
('b95a5333-b43b-4717-8798-c0f8249104ed'::uuid,1,'b3e2f9821aad372b','88e66ab4adffd4e2c0ef6a9b0f306879','A desistência voluntária pode decorrer de conselho de terceiro, se a decisão final for livre.',1,'Voluntariedade não equivale a espontaneidade.','CP, art. 15 e 16'),
('b95a5333-b43b-4717-8798-c0f8249104ed'::uuid,3,'b3e2f9821aad372b','88e66ab4adffd4e2c0ef6a9b0f306879','A restituição após consumação converte o fato em desistência voluntária.',0,'Art. 16 atua sobre a pena, não desfaz consumação.','CP, art. 15 e 16'),
('b95a5333-b43b-4717-8798-c0f8249104ed'::uuid,7,'b3e2f9821aad372b','88e66ab4adffd4e2c0ef6a9b0f306879','O impedimento eficaz voluntário após execução esgotada e a restituição de coisa após consumação têm pressupostos distintos.',1,'Arts. 15 e 16.','CP, art. 15 e 16'),
('842f8dcb-eb3d-4ea5-b417-16da4a44fc51'::uuid,1,'9efe74f72334de3d','ed25a25ffdf272b7a977df80a54cac7f','A vigilância eletrônica, isoladamente, não caracteriza a impossibilidade absoluta de consumar furto.',1,'Súmula 567/STJ.','CP, art. 17; STJ Súmula 567; STF Súmula 145'),
('842f8dcb-eb3d-4ea5-b417-16da4a44fc51'::uuid,3,'9efe74f72334de3d','ed25a25ffdf272b7a977df80a54cac7f','O flagrante preparado somente se enquadra na Súmula 145/STF quando a preparação torna impossível consumar o delito.',1,'A inviabilidade de consumação é decisiva.','CP, art. 17; STJ Súmula 567; STF Súmula 145'),
('842f8dcb-eb3d-4ea5-b417-16da4a44fc51'::uuid,7,'9efe74f72334de3d','ed25a25ffdf272b7a977df80a54cac7f','A absoluta impropriedade do objeto é fundamento distinto da mera vigilância do estabelecimento.',1,'Art. 17 e Súmula 567/STJ.','CP, art. 17; STJ Súmula 567; STF Súmula 145'),
('b7818ee7-0c3a-4873-855e-d5753baf60f4'::uuid,1,'e17ffd47780926ba','d5a5da0ad44b829ad34faea72facff2b','O dolo no delito antecedente permite atribuir qualquer agravador causal, mesmo imprevisível.',0,'Art. 19 exige pelo menos culpa.','CP, arts. 18 e 19'),
('b7818ee7-0c3a-4873-855e-d5753baf60f4'::uuid,3,'e17ffd47780926ba','d5a5da0ad44b829ad34faea72facff2b','O resultado agravador não previsto é juridicamente inimputável, ainda que previsível e decorrente de negligência.',0,'A culpa inconsciente admite ausência de previsão.','CP, arts. 18 e 19'),
('b7818ee7-0c3a-4873-855e-d5753baf60f4'::uuid,7,'e17ffd47780926ba','d5a5da0ad44b829ad34faea72facff2b','Preterdolo pressupõe necessariamente assunção do risco do resultado agravador.',0,'Preterdolo envolve dolo antecedente e culpa no consequente.','CP, arts. 18 e 19'),
('1a68607d-ea73-452d-8a11-e5cf28b57158'::uuid,1,'e555ddf9788ee5a0','eddfb7936a33b2a1bd7179cb7a15d57a','O erro sobre fatos que, se reais, justificariam a reação tem disciplina distinta do erro sobre a existência jurídica da permissão.',1,'Arts. 20, § 1º, e 21.','CP, art. 20, § 1º; 21'),
('1a68607d-ea73-452d-8a11-e5cf28b57158'::uuid,3,'e555ddf9788ee5a0','eddfb7936a33b2a1bd7179cb7a15d57a','Erro plenamente justificado sobre situação fática que legitimaria a ação, se real, pode conduzir à isenção do art. 20, § 1º.',1,'É descriminante putativa fática.','CP, art. 20, § 1º; 21'),
('1a68607d-ea73-452d-8a11-e5cf28b57158'::uuid,7,'e555ddf9788ee5a0','eddfb7936a33b2a1bd7179cb7a15d57a','O erro inevitável sobre a permissão jurídica torna o fato objetivamente justificado.',0,'Exclui culpabilidade, não ilicitude.','CP, art. 20, § 1º; 21'),
('cc9640cb-d752-4db5-9828-a49910c70bc9'::uuid,1,'9610e980d896e3c9','74080f975d2f605edd2a0dfab111daa0','A isenção da pessoa induzida a erro essencial impede necessariamente responsabilizar quem determinou o engano.',0,'Art. 20, § 2º, prevê imputação própria.','CP, art. 20, §§ 2º e 3º'),
('cc9640cb-d752-4db5-9828-a49910c70bc9'::uuid,3,'9610e980d896e3c9','74080f975d2f605edd2a0dfab111daa0','O erro na identificação da vítima impõe considerar suas qualidades reais, mesmo quando o agente visava pessoa diversa.',0,'Art. 20, § 3º, indica a pessoa visada.','CP, art. 20, §§ 2º e 3º'),
('cc9640cb-d752-4db5-9828-a49910c70bc9'::uuid,7,'9610e980d896e3c9','74080f975d2f605edd2a0dfab111daa0','O equívoco de identidade não produz, isoladamente, isenção de pena.',1,'Art. 20, § 3º.','CP, art. 20, §§ 2º e 3º'),
('8c8b942a-e753-465a-8f97-a19ab48a9651'::uuid,1,'5c9a389c0668b406','af9116941f019ded6de0f243e316d107','A obediência hierárquica qualificada pode afastar a culpabilidade, enquanto o estrito dever legal pode justificar o fato.',1,'Arts. 22 e 23, III.','CP, art. 22 e 23'),
('8c8b942a-e753-465a-8f97-a19ab48a9651'::uuid,3,'5c9a389c0668b406','af9116941f019ded6de0f243e316d107','A ordem manifestamente ilegal não fundamenta a excludente de obediência do art. 22.',1,'A norma exige ordem não manifestamente ilegal.','CP, art. 22 e 23'),
('8c8b942a-e753-465a-8f97-a19ab48a9651'::uuid,7,'5c9a389c0668b406','af9116941f019ded6de0f243e316d107','O estrito cumprimento de dever legal justifica automaticamente condutas excedentes.',0,'Art. 23, parágrafo único, disciplina excesso.','CP, art. 22 e 23'),
('ca587ffe-31b2-4bbb-aadb-afdddc2fef25'::uuid,1,'5a99a8c0b6e851b6','5f5188d61019ad70286ef17d5872ecb2','A iminência da agressão injusta impede a incidência da legítima defesa.',0,'Art. 25 contempla agressão atual ou iminente.','CP, art. 23 a 25'),
('ca587ffe-31b2-4bbb-aadb-afdddc2fef25'::uuid,3,'5a99a8c0b6e851b6','5f5188d61019ad70286ef17d5872ecb2','A defesa legítima de terceiro exige os requisitos gerais de necessidade e moderação.',1,'O direito alheio é protegido pelo art. 25.','CP, art. 23 a 25'),
('ca587ffe-31b2-4bbb-aadb-afdddc2fef25'::uuid,7,'5a99a8c0b6e851b6','5f5188d61019ad70286ef17d5872ecb2','A defesa inicialmente lícita pode deixar de justificar uma reação deliberada após a cessação da agressão.',1,'A proteção não cobre excesso posterior.','CP, art. 23 a 25'),
('a97337d7-1115-44a3-bcb0-266b509f6527'::uuid,1,'05023f0dce56722f','8e15f6ebc41f8348cd9290a94b30cee1','A existência de condição preexistente que contribui com a ação para o resultado rompe necessariamente a causalidade.',0,'Concausa pode coexistir com contribuição da ação.','CP, art. 13 e 18'),
('a97337d7-1115-44a3-bcb0-266b509f6527'::uuid,3,'05023f0dce56722f','8e15f6ebc41f8348cd9290a94b30cee1','A existência de duas condições causais impede a imputação do resultado a qualquer delas.',0,'O art. 13 não exige causa única.','CP, art. 13 e 18'),
('a97337d7-1115-44a3-bcb0-266b509f6527'::uuid,7,'05023f0dce56722f','8e15f6ebc41f8348cd9290a94b30cee1','Uma concausa anterior que contribui com a ação pode coexistir com imputação dolosa do resultado.',1,'O elemento subjetivo exige análise própria.','CP, art. 13 e 18'),
('55360f36-1b21-4360-987d-09714249c82a'::uuid,1,'9331ee355a30ea07','93db7fee4d1d60a0dd4791efbebe29b4','A imputação do resultado por omissão depende da possibilidade concreta de agir, além do dever.',1,'Art. 13, § 2º.','CP, art. 13, § 2º'),
('55360f36-1b21-4360-987d-09714249c82a'::uuid,3,'9331ee355a30ea07','93db7fee4d1d60a0dd4791efbebe29b4','A impossibilidade de impedir o resultado, sem conduta anterior imputável, pode excluir sua atribuição pela omissão.',1,'É necessária possibilidade de agir.','CP, art. 13, § 2º'),
('55360f36-1b21-4360-987d-09714249c82a'::uuid,7,'9331ee355a30ea07','93db7fee4d1d60a0dd4791efbebe29b4','A existência de resultado material é suficiente para responsabilizar qualquer garantidor, mesmo impossibilitado de agir.',0,'A responsabilidade não é objetiva.','CP, art. 13, § 2º'),
('406a5fc5-2f4c-4072-85c6-00f1f7fdb349'::uuid,1,'386f6b677ed74341','a4becdb5b0e35fb2813b2b85933e1650','Em crime formal já consumado, a renúncia à vantagem que constitui mero exaurimento desfaz a consumação.',0,'Exaurimento não integra a consumação do tipo descrito.','CP, art. 14 e 15'),
('406a5fc5-2f4c-4072-85c6-00f1f7fdb349'::uuid,3,'386f6b677ed74341','a4becdb5b0e35fb2813b2b85933e1650','A falta de obtenção da vantagem visada impede sempre a consumação de crime formal.',0,'Depende dos elementos do tipo; a vantagem pode ser exaurimento.','CP, art. 14 e 15'),
('406a5fc5-2f4c-4072-85c6-00f1f7fdb349'::uuid,7,'386f6b677ed74341','a4becdb5b0e35fb2813b2b85933e1650','A desistência voluntária pode retroagir para eliminar a consumação que já ocorreu.',0,'Art. 15 pressupõe não consumação.','CP, art. 14 e 15'),
('8bbe4d54-f007-4dd9-a5a9-0b15c707d665'::uuid,1,'bcfb50e377a60832','05522238766e151da7b6a6f7f8d2007f','Na desistência voluntária, o agente responde pelos atos anteriores que constituam infrações autônomas.',1,'Art. 15.','CP, art. 15 e 14'),
('8bbe4d54-f007-4dd9-a5a9-0b15c707d665'::uuid,3,'bcfb50e377a60832','05522238766e151da7b6a6f7f8d2007f','A renúncia voluntária durante execução ainda possível impõe a mesma redução prevista para tentativa punível.',0,'O efeito jurídico é distinto.','CP, art. 15 e 14'),
('8bbe4d54-f007-4dd9-a5a9-0b15c707d665'::uuid,7,'bcfb50e377a60832','05522238766e151da7b6a6f7f8d2007f','A desistência voluntária pode ocorrer antes de esgotada a execução, se o agente puder prosseguir e livremente não o fizer.',1,'Art. 15.','CP, art. 15 e 14'),
('552fbe45-f623-4368-996c-820240e8d81e'::uuid,1,'7f99133d8a6ad4b7','d0c0fd297ffcf1359e4342724bbf3910','A violência exclusivamente contra a coisa impede, por si só, o arrependimento posterior do art. 16.',0,'A restrição é violência ou grave ameaça à pessoa.','CP, art. 16'),
('552fbe45-f623-4368-996c-820240e8d81e'::uuid,3,'7f99133d8a6ad4b7','d0c0fd297ffcf1359e4342724bbf3910','A restituição voluntária anterior ao recebimento da denúncia pode satisfazer o requisito temporal do art. 16.',1,'O limite legal é o recebimento.','CP, art. 16'),
('552fbe45-f623-4368-996c-820240e8d81e'::uuid,7,'7f99133d8a6ad4b7','d0c0fd297ffcf1359e4342724bbf3910','O arrependimento posterior, quando cabível, reduz a pena de crime já consumado.',1,'Não desfaz consumação.','CP, art. 16'),
('d1bc5f50-eb7d-439b-99f0-f000312fe6a1'::uuid,1,'bdfa1137c6cb51d1','ef8904893c10bcb8993e6f4ea19024d0','A falha ocasional de meio normalmente eficaz torna o crime impossível em qualquer caso.',0,'Art. 17 exige ineficácia absoluta.','CP, art. 14 e 17'),
('d1bc5f50-eb7d-439b-99f0-f000312fe6a1'::uuid,3,'bdfa1137c6cb51d1','ef8904893c10bcb8993e6f4ea19024d0','A ineficácia relativa do meio satisfaz o requisito do art. 17 quando a execução já se iniciou.',0,'A impossibilidade deve ser absoluta.','CP, art. 14 e 17'),
('d1bc5f50-eb7d-439b-99f0-f000312fe6a1'::uuid,7,'bdfa1137c6cb51d1','ef8904893c10bcb8993e6f4ea19024d0','O esgotamento da execução transforma uma falha relativa em ineficácia absoluta.',0,'Esgotamento e aptidão objetiva são critérios distintos.','CP, art. 14 e 17'),
('32ca9d82-d1f1-44a2-b62a-1f2d063fb1da'::uuid,1,'15ab6315a9a00783','cbe661115ded8f1a7f764f592299d2eb','Mesmo quando vencível, o erro essencial exclui o dolo; eventual punição por culpa possui requisitos próprios.',1,'Art. 20, caput.','CP, art. 18 e 20'),
('32ca9d82-d1f1-44a2-b62a-1f2d063fb1da'::uuid,3,'15ab6315a9a00783','cbe661115ded8f1a7f764f592299d2eb','Erro sobre elementar do tipo derivado de culpa pode permitir punição culposa quando prevista e presentes seus requisitos.',1,'Art. 20, caput.','CP, art. 18 e 20'),
('32ca9d82-d1f1-44a2-b62a-1f2d063fb1da'::uuid,7,'15ab6315a9a00783','cbe661115ded8f1a7f764f592299d2eb','O erro essencial evitável preserva necessariamente o dolo.',0,'O caput exclui dolo.','CP, art. 18 e 20'),
('b66bdab9-525b-427d-bdae-6c6ca16be5c0'::uuid,1,'fa25cc5b6eb8df06','e6cb77c2833467ba771593cf50cef96a','A descriminante putativa fática derivada de culpa gera isenção mesmo quando o fato é punível culposamente.',0,'Ressalva do art. 20, § 1º.','CP, art. 20, § 1º; 23 e 25'),
('b66bdab9-525b-427d-bdae-6c6ca16be5c0'::uuid,3,'fa25cc5b6eb8df06','e6cb77c2833467ba771593cf50cef96a','A crença plenamente justificada em agressão inexistente não equivale à existência de defesa real.',1,'A situação é imaginada.','CP, art. 20, § 1º; 23 e 25'),
('b66bdab9-525b-427d-bdae-6c6ca16be5c0'::uuid,7,'fa25cc5b6eb8df06','e6cb77c2833467ba771593cf50cef96a','A punição culposa na descriminante putativa fática exige erro derivado de culpa e previsão da modalidade culposa.',1,'Ressalva do art. 20, § 1º.','CP, art. 20, § 1º; 23 e 25'),
('6450632a-8ef5-4cca-8d53-3b62a350e4a5'::uuid,1,'df5864f24760a652','57f3107c6596d9fcb339233a1ed8fa2a','A obediência a ordem não manifestamente ilegal protege automaticamente atos voluntários que extrapolam seu conteúdo.',0,'O art. 22 exige estrita obediência.','CP, art. 22'),
('6450632a-8ef5-4cca-8d53-3b62a350e4a5'::uuid,3,'df5864f24760a652','57f3107c6596d9fcb339233a1ed8fa2a','O ato adicional não ordenado deve ser apreciado conforme seus próprios requisitos de responsabilidade.',1,'A excludente não se estende automaticamente.','CP, art. 22'),
('6450632a-8ef5-4cca-8d53-3b62a350e4a5'::uuid,7,'df5864f24760a652','57f3107c6596d9fcb339233a1ed8fa2a','A excludente de obediência hierárquica exige necessariamente licitude objetiva da ordem.',0,'A lei exige que não seja manifestamente ilegal.','CP, art. 22'),
('3746f2a5-7a7f-423c-9524-67edc638105b'::uuid,1,'f515acb078b26da0','234e74105281843bf5dd248c2f6552cc','O dever legal de enfrentar o perigo restringe a alegação de estado de necessidade.',1,'Art. 24, § 1º.','CP, art. 24, §§ 1º e 2º; 25'),
('3746f2a5-7a7f-423c-9524-67edc638105b'::uuid,3,'f515acb078b26da0','234e74105281843bf5dd248c2f6552cc','Se era razoável exigir o sacrifício do direito ameaçado, o § 2º pode admitir diminuição de pena.',1,'Não corresponde à justificante plena.','CP, art. 24, §§ 1º e 2º; 25'),
('3746f2a5-7a7f-423c-9524-67edc638105b'::uuid,7,'f515acb078b26da0','234e74105281843bf5dd248c2f6552cc','A restrição por dever de enfrentar perigo se estende automaticamente à legítima defesa contra agressão injusta.',0,'São justificantes com requisitos distintos.','CP, art. 24, §§ 1º e 2º; 25'),
('bb574ceb-766c-462e-8fc4-884fe175ef2e'::uuid,1,'9ac452e71e58279c','17353f558143ae84b391595ab1d84a22','A intenção de causar um resultado material substitui a demonstração de contribuição causal para ele.',0,'Art. 13.','CP, art. 13 e 14'),
('bb574ceb-766c-462e-8fc4-884fe175ef2e'::uuid,3,'9ac452e71e58279c','17353f558143ae84b391595ab1d84a22','A causa absolutamente independente que produz sozinha o resultado obriga a afastar também toda análise da tentativa anterior.',0,'Atos executórios idôneos podem subsistir como tentativa.','CP, art. 13 e 14'),
('bb574ceb-766c-462e-8fc4-884fe175ef2e'::uuid,7,'9ac452e71e58279c','17353f558143ae84b391595ab1d84a22','A ausência de nexo com o resultado implica necessariamente ineficácia absoluta dos atos executórios.',0,'Causalidade concreta e idoneidade não são a mesma coisa.','CP, art. 13 e 14'),
('29fdb767-3895-41fb-a5a8-4c3f613dfcab'::uuid,1,'6f92b6037123dcd2','0fe55c329776c62c451514775fe77d8b','A criação culposa de risco por conduta anterior é juridicamente incapaz de gerar dever de agir.',0,'Art. 13, § 2º, c, não exige dolo anterior.','CP, art. 13, § 2º; 18'),
('29fdb767-3895-41fb-a5a8-4c3f613dfcab'::uuid,3,'6f92b6037123dcd2','0fe55c329776c62c451514775fe77d8b','A criação de risco pode ser fonte própria de garantia, distinta da obrigação legal expressa.',1,'Alíneas a e c.','CP, art. 13, § 2º; 18'),
('29fdb767-3895-41fb-a5a8-4c3f613dfcab'::uuid,7,'6f92b6037123dcd2','0fe55c329776c62c451514775fe77d8b','A fonte de garantia por risco criado não dispensa a demonstração da responsabilidade subjetiva pela omissão.',1,'Arts. 13 e 18.','CP, art. 13, § 2º; 18'),
('9fc1696a-e239-4f8d-9481-bcaa79f335a2'::uuid,1,'91e204e1b6eacf4e','21a4c1a48c8e805259d91ae46adb4066','Uma interferência temporária pode ser seguida de desistência voluntária se o agente ainda puder prosseguir e decidir parar.',1,'O motivo decisivo da não consumação importa.','CP, art. 14 e 15'),
('9fc1696a-e239-4f8d-9481-bcaa79f335a2'::uuid,3,'91e204e1b6eacf4e','21a4c1a48c8e805259d91ae46adb4066','Restabelecida a possibilidade de prosseguir, a renúncia livre que impede a consumação pode configurar desistência voluntária.',1,'Art. 15, execução não esgotada.','CP, art. 14 e 15'),
('9fc1696a-e239-4f8d-9481-bcaa79f335a2'::uuid,7,'91e204e1b6eacf4e','21a4c1a48c8e805259d91ae46adb4066','A ocorrência de qualquer obstáculo externo anterior basta para classificar a não consumação como tentativa.',0,'É necessário examinar se foi decisivo.','CP, art. 14 e 15'),
('25e60539-ef2b-49e8-9746-1e058a68d198'::uuid,1,'3bb777905f71db5b','5b72456cb589202eb91e7ff48fbaddd7','Erro de proibição evitável e arrependimento posterior possuem a mesma faixa legal de diminuição de pena.',0,'Art. 21: 1/6 a 1/3; art. 16: 1 a 2/3.','CP, art. 16 e 21'),
('25e60539-ef2b-49e8-9746-1e058a68d198'::uuid,3,'3bb777905f71db5b','5b72456cb589202eb91e7ff48fbaddd7','O arrependimento posterior legalmente configurado isenta de pena o autor do crime.',0,'Art. 16 prevê diminuição.','CP, art. 16 e 21'),
('25e60539-ef2b-49e8-9746-1e058a68d198'::uuid,7,'3bb777905f71db5b','5b72456cb589202eb91e7ff48fbaddd7','O erro de proibição evitável pode reduzir a pena de um sexto a um terço.',1,'Art. 21.','CP, art. 16 e 21'),
('b140db46-1aab-4f75-a7fa-b09c33b06afd'::uuid,1,'4125260d4994e616','7b2e87715006e966affbc158b7b877ea','A crença do agente na aptidão do objeto afasta a impropriedade absoluta demonstrada.',0,'O critério do art. 17 é objetivo.','CP, art. 17; STJ Súmula 567'),
('b140db46-1aab-4f75-a7fa-b09c33b06afd'::uuid,3,'4125260d4994e616','7b2e87715006e966affbc158b7b877ea','A impropriedade absoluta do objeto impede a punição da tentativa, nos termos do art. 17.',1,'Ainda que exista dolo.','CP, art. 17; STJ Súmula 567'),
('b140db46-1aab-4f75-a7fa-b09c33b06afd'::uuid,7,'4125260d4994e616','7b2e87715006e966affbc158b7b877ea','A detecção do agente não comprova, isoladamente, impossibilidade absoluta de consumação.',1,'O critério do art. 17 é objetivo.','CP, art. 17; STJ Súmula 567'),
('43a67989-d236-4a85-84c0-68135f438f17'::uuid,1,'527d2e7ac76a8f61','b966e9eb1c6aa32fbc0a7f3b3f8ed0c1','Assumir o risco do resultado agravador pode configurar dolo eventual quanto a ele.',1,'Art. 18, I.','CP, art. 18 e 19'),
('43a67989-d236-4a85-84c0-68135f438f17'::uuid,3,'527d2e7ac76a8f61','b966e9eb1c6aa32fbc0a7f3b3f8ed0c1','A ausência de previsão exclui toda culpa, mesmo diante de resultado previsível e negligência comprovada.',0,'Culpa inconsciente admite ausência de previsão.','CP, art. 18 e 19'),
('43a67989-d236-4a85-84c0-68135f438f17'::uuid,7,'527d2e7ac76a8f61','b966e9eb1c6aa32fbc0a7f3b3f8ed0c1','O nexo e o dolo antecedente bastam para imputar dolosamente qualquer agravador.',0,'Art. 19 exige elemento subjetivo próprio.','CP, art. 18 e 19'),
('83e0e0a5-1168-4c18-809d-b8a33f40ee67'::uuid,1,'9e78d8d3637332c5','7c98edb85b92b03dc639120c22c77506','O terceiro determinador do erro fica necessariamente isento quando o enganado age sob erro plenamente justificado.',0,'Art. 20, § 2º.','CP, art. 20, §§ 1º e 2º'),
('83e0e0a5-1168-4c18-809d-b8a33f40ee67'::uuid,3,'9e78d8d3637332c5','7c98edb85b92b03dc639120c22c77506','A responsabilidade penal do determinador do erro prescinde da avaliação de seu elemento subjetivo.',0,'A imputação deve ser individual.','CP, art. 20, §§ 1º e 2º'),
('83e0e0a5-1168-4c18-809d-b8a33f40ee67'::uuid,7,'9e78d8d3637332c5','7c98edb85b92b03dc639120c22c77506','A inexistência da agressão suposta não exclui por si a imputação própria do terceiro que determinou o erro.',1,'Art. 20, § 2º.','CP, art. 20, §§ 1º e 2º'),
('80ad3d1a-6547-4d77-bf7a-78c1dc9ff97b'::uuid,1,'c0557d30c8b30b50','022887b19eb3707e365526b06de77f14','No erro sobre a pessoa, consideram-se as qualidades da pessoa visada pelo agente.',1,'Art. 20, § 3º.','CP, art. 20, § 3º; 21'),
('80ad3d1a-6547-4d77-bf7a-78c1dc9ff97b'::uuid,3,'c0557d30c8b30b50','022887b19eb3707e365526b06de77f14','O erro inevitável sobre a ilicitude isenta de pena nos termos do art. 21.',1,'Atua sobre culpabilidade.','CP, art. 20, § 3º; 21'),
('80ad3d1a-6547-4d77-bf7a-78c1dc9ff97b'::uuid,7,'c0557d30c8b30b50','022887b19eb3707e365526b06de77f14','O erro de proibição inevitável equivale a justificante real.',0,'Não exclui ilicitude.','CP, art. 20, § 3º; 21'),
('730d66d5-8217-4b85-be58-41adc27f2ac5'::uuid,1,'ded6019a3c1d1ce2','e2f3d79e6d6b99b83bbcf0744e59b235','A coação física absoluta que elimina controle voluntário do movimento afasta a própria conduta voluntária.',1,'Distinção doutrinária da coação moral.','CP, art. 22 e 23'),
('730d66d5-8217-4b85-be58-41adc27f2ac5'::uuid,3,'ded6019a3c1d1ce2','e2f3d79e6d6b99b83bbcf0744e59b235','A coação moral irresistível elimina necessariamente o movimento voluntário em sentido físico.',0,'A ação subsiste, mas há inexigibilidade.','CP, art. 22 e 23'),
('730d66d5-8217-4b85-be58-41adc27f2ac5'::uuid,7,'ded6019a3c1d1ce2','e2f3d79e6d6b99b83bbcf0744e59b235','Coação física absoluta e coação moral irresistível atuam obrigatoriamente no mesmo plano analítico.',0,'Conduta e culpabilidade são distintos.','CP, art. 22 e 23'),
('de4a90d6-c643-4b90-9b26-61a2f1231a5d'::uuid,1,'503d8485fb5b3bb5','7fa0e4bb070fbe805ba9ce488737e684','A legítima defesa pode proteger direito de terceiro, desde que atendidos os requisitos do art. 25.',1,'O caput admite direito próprio ou alheio.','CP, art. 23 a 25'),
('de4a90d6-c643-4b90-9b26-61a2f1231a5d'::uuid,3,'503d8485fb5b3bb5','7fa0e4bb070fbe805ba9ce488737e684','A retaliação deliberada após cessação da agressão fica automaticamente coberta pela defesa inicial.',0,'Falta agressão atual ou iminente.','CP, art. 23 a 25'),
('de4a90d6-c643-4b90-9b26-61a2f1231a5d'::uuid,7,'503d8485fb5b3bb5','7fa0e4bb070fbe805ba9ce488737e684','A continuação deliberada da reação após cessar a agressão pode configurar excesso doloso punível.',1,'Arts. 23, parágrafo único, e 25.','CP, art. 23 a 25');
UPDATE public.mo_nc_retention_items SET tac_id='T007-B01',tac_gab=2 WHERE source_id='407df16e-4073-492f-bf3f-9bf05bf1f39d'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B02',tac_gab=0 WHERE source_id='be8a33ef-4303-447e-8838-8e22fa72cc47'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B03',tac_gab=3 WHERE source_id='394c8c8c-4eb7-4c34-a204-20611de7d10c'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B04',tac_gab=1 WHERE source_id='b95a5333-b43b-4717-8798-c0f8249104ed'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B05',tac_gab=1 WHERE source_id='842f8dcb-eb3d-4ea5-b417-16da4a44fc51'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B06',tac_gab=3 WHERE source_id='b7818ee7-0c3a-4873-855e-d5753baf60f4'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B07',tac_gab=0 WHERE source_id='1a68607d-ea73-452d-8a11-e5cf28b57158'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B08',tac_gab=2 WHERE source_id='cc9640cb-d752-4db5-9828-a49910c70bc9'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B09',tac_gab=3 WHERE source_id='8c8b942a-e753-465a-8f97-a19ab48a9651'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B10',tac_gab=1 WHERE source_id='ca587ffe-31b2-4bbb-aadb-afdddc2fef25'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B11',tac_gab=0 WHERE source_id='a97337d7-1115-44a3-bcb0-266b509f6527'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B12',tac_gab=0 WHERE source_id='55360f36-1b21-4360-987d-09714249c82a'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B13',tac_gab=2 WHERE source_id='406a5fc5-2f4c-4072-85c6-00f1f7fdb349'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B14',tac_gab=3 WHERE source_id='8bbe4d54-f007-4dd9-a5a9-0b15c707d665'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B15',tac_gab=1 WHERE source_id='552fbe45-f623-4368-996c-820240e8d81e'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B16',tac_gab=2 WHERE source_id='d1bc5f50-eb7d-439b-99f0-f000312fe6a1'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B17',tac_gab=0 WHERE source_id='32ca9d82-d1f1-44a2-b62a-1f2d063fb1da'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B18',tac_gab=3 WHERE source_id='b66bdab9-525b-427d-bdae-6c6ca16be5c0'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B19',tac_gab=2 WHERE source_id='6450632a-8ef5-4cca-8d53-3b62a350e4a5'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B20',tac_gab=1 WHERE source_id='3746f2a5-7a7f-423c-9524-67edc638105b'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B21',tac_gab=3 WHERE source_id='bb574ceb-766c-462e-8fc4-884fe175ef2e'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B22',tac_gab=0 WHERE source_id='29fdb767-3895-41fb-a5a8-4c3f613dfcab'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B23',tac_gab=2 WHERE source_id='9fc1696a-e239-4f8d-9481-bcaa79f335a2'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B24',tac_gab=2 WHERE source_id='25e60539-ef2b-49e8-9746-1e058a68d198'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B25',tac_gab=1 WHERE source_id='b140db46-1aab-4f75-a7fa-b09c33b06afd'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B26',tac_gab=3 WHERE source_id='43a67989-d236-4a85-84c0-68135f438f17'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B27',tac_gab=0 WHERE source_id='83e0e0a5-1168-4c18-809d-b8a33f40ee67'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B28',tac_gab=1 WHERE source_id='80ad3d1a-6547-4d77-bf7a-78c1dc9ff97b'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B29',tac_gab=2 WHERE source_id='730d66d5-8217-4b85-be58-41adc27f2ac5'::uuid AND stage=1;
UPDATE public.mo_nc_retention_items SET tac_id='T007-B30',tac_gab=0 WHERE source_id='de4a90d6-c643-4b90-9b26-61a2f1231a5d'::uuid AND stage=1;
CREATE VIEW public.mo_nc_retention_queue WITH (security_invoker=true) AS
WITH eligible AS (
 SELECT a.*, CASE WHEN pg_input_is_valid(a.belief,'jsonb') THEN a.belief::jsonb ELSE NULL END AS e
 FROM public.mo_attempts a WHERE NOT a.retest AND (NOT a.ok OR a.diag='Acerto frágil')
), latest AS (
 SELECT DISTINCT ON(a.user_id,a.question_id) a.user_id,a.question_id source_id,a.block_id origin_block,a.subject,a.tag,a.created_at origin_at,a.ok source_ok,a.conf,a.e,i.tac_id,i.tac_gab
 FROM eligible a JOIN public.mo_nc_retention_items i ON i.source_id=a.question_id AND i.stage=1
 JOIN public.mo_questions q ON q.id=a.question_id AND i.qhash=md5(jsonb_build_array(q.subject,q.tipo,q.n,q.stem,q.alts,q.gab,q.tag,q.art)::text)
 WHERE a.e->>'v'='2' AND a.e->>'f'='p' AND a.e->>'e'='1' AND a.e->'b'->>'fp'=i.fp
 ORDER BY a.user_id,a.question_id,a.created_at DESC,a.block_id DESC
), progress AS (
 SELECT l.*, a1.ok ok1,a1.answered_at at1,a3.ok ok3,a3.answered_at at3,a7.ok ok7,a7.answered_at at7,
 EXISTS(SELECT 1 FROM public.mo_attempts rt WHERE rt.user_id=l.user_id AND rt.block_id=l.origin_block AND rt.question_id=l.source_id AND rt.retest AND rt.ok) OR coalesce(l.e->'u'->>'id'=l.tac_id AND l.e->'u'->>'v'='1' AND l.e->'u'->>'a'=l.tac_gab::text,false) AS recovered,
 EXISTS(SELECT 1 FROM public.mo_nc_retention_answers old WHERE old.user_id=l.user_id AND old.source_id=l.source_id AND old.origin_block<>l.origin_block) AS exhausted
 FROM latest l
 LEFT JOIN public.mo_nc_retention_answers a1 ON a1.user_id=l.user_id AND a1.source_id=l.source_id AND a1.origin_block=l.origin_block AND a1.stage=1
 LEFT JOIN public.mo_nc_retention_answers a3 ON a3.user_id=l.user_id AND a3.source_id=l.source_id AND a3.origin_block=l.origin_block AND a3.stage=3
 LEFT JOIN public.mo_nc_retention_answers a7 ON a7.user_id=l.user_id AND a7.source_id=l.source_id AND a7.origin_block=l.origin_block AND a7.stage=7
), next_step AS (
 SELECT p.*, CASE WHEN exhausted THEN NULL WHEN at1 IS NULL THEN 1 WHEN at3 IS NULL THEN 3 WHEN (NOT ok1 OR NOT ok3) AND at7 IS NULL THEN 7 ELSE NULL END AS stage,
 CASE WHEN exhausted THEN 'N1' WHEN at7 IS NOT NULL THEN CASE WHEN ok7 THEN 'N3' ELSE 'N1' END WHEN at3 IS NOT NULL THEN CASE WHEN ok3 AND ok1 THEN 'N4' WHEN ok3 THEN 'N3' ELSE 'N1' END WHEN at1 IS NOT NULL THEN CASE WHEN ok1 THEN 'N3' ELSE 'N1' END WHEN recovered THEN 'N2' ELSE 'N1' END AS level
 FROM progress p
), due AS (
 SELECT n.*,CASE stage WHEN 1 THEN origin_at+interval '24 hours' WHEN 3 THEN greatest(origin_at+interval '72 hours',at1+interval '48 hours') WHEN 7 THEN greatest(origin_at+interval '168 hours',at3+interval '96 hours') END AS due_at
 FROM next_step n
)
SELECT d.user_id,d.source_id,d.origin_block,d.subject,d.tag,d.origin_at,d.conf,d.level,d.stage,d.due_at,coalesce(d.due_at<=now(),false) AS ready,d.exhausted,d.ok1,d.ok3,d.ok7,d.at1,d.at3,d.at7,d.recovered,i.stem,i.art
FROM due d LEFT JOIN public.mo_nc_retention_items i ON i.source_id=d.source_id AND i.stage=d.stage;
REVOKE ALL ON public.mo_nc_retention_queue FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.mo_nc_retention_queue TO authenticated;
CREATE FUNCTION mo_private.mo_nc_answer(p_source uuid,p_origin uuid,p_stage smallint,p_chosen smallint) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=auth.uid(); q record; i record; prior record; result jsonb;
BEGIN
 IF u IS NULL OR NOT EXISTS(SELECT 1 FROM public.mo_owner WHERE user_id=u) THEN RAISE EXCEPTION 'Acesso negado'; END IF;
 IF p_chosen IS NULL OR p_chosen NOT IN(0,1,2) OR p_stage IS NULL OR p_stage NOT IN(1,3,7) THEN RAISE EXCEPTION 'Marcação inválida'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,64));
 SELECT * INTO prior FROM public.mo_nc_retention_answers WHERE user_id=u AND source_id=p_source AND stage=p_stage;
 IF FOUND THEN
   IF prior.origin_block<>p_origin OR prior.chosen<>p_chosen THEN RAISE EXCEPTION 'Aferição já registrada'; END IF;
 ELSE
   SELECT * INTO q FROM public.mo_nc_retention_queue WHERE user_id=u AND source_id=p_source AND origin_block=p_origin AND stage=p_stage AND ready;
   IF NOT FOUND THEN RAISE EXCEPTION 'Aferição indisponível ou fora do intervalo'; END IF;
   IF (SELECT count(*) FROM public.mo_nc_retention_answers WHERE user_id=u AND (answered_at AT TIME ZONE 'America/Sao_Paulo')::date=(now() AT TIME ZONE 'America/Sao_Paulo')::date)>=3 THEN RAISE EXCEPTION 'Limite de 3 aferições por dia alcançado'; END IF;
   SELECT * INTO STRICT i FROM public.mo_nc_retention_items WHERE source_id=p_source AND stage=p_stage;
   INSERT INTO public.mo_nc_retention_answers(user_id,source_id,origin_block,stage,chosen,ok) VALUES(u,p_source,p_origin,p_stage,p_chosen,p_chosen=i.gab) RETURNING * INTO prior;
 END IF;
 SELECT * INTO STRICT i FROM public.mo_nc_retention_items WHERE source_id=p_source AND stage=p_stage;
 RETURN jsonb_build_object('ok',prior.ok,'gab',i.gab,'comment',i.comment,'art',i.art,'answered_at',prior.answered_at);
END $fn$;
REVOKE ALL ON FUNCTION mo_private.mo_nc_answer(uuid,uuid,smallint,smallint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION mo_private.mo_nc_answer(uuid,uuid,smallint,smallint) TO authenticated;
CREATE FUNCTION public.mo_nc_answer(p_source uuid,p_origin uuid,p_stage smallint,p_chosen smallint) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT mo_private.mo_nc_answer(p_source,p_origin,p_stage,p_chosen) $fn$;
REVOKE ALL ON FUNCTION public.mo_nc_answer(uuid,uuid,smallint,smallint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.mo_nc_answer(uuid,uuid,smallint,smallint) TO authenticated;
