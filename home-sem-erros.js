'use strict';
/* Remove o cartao "Inteligencia de Erros" do Painel Geral.
   Redefine home() com o mesmo conteudo de app.js, sem esse cartao. */
(()=>{
 if(typeof home!=='function'||typeof moCoverageCard!=='function')return;
 home=function(){
  const s=stats(records),items=BASE.map(x=>({...x,s:stat(x.id)}));
  const hist=(HIST?[['Revisões',fmt(HIST.r)],['Questões',fmt(HIST.a+HIST.e)],['Acertos',fmt(HIST.a)],['Desempenho',pct(HIST.a+HIST.e?100*HIST.a/(HIST.a+HIST.e):null)]]:[['Histórico','Não informado']]).map(([l,v])=>`<div class="metric" data-svo-tone="${l==='Acertos'?'green':l==='Desempenho'&&HIST?color(HIST.a+HIST.e?100*HIST.a/(HIST.a+HIST.e):null):'neutral'}"><label>${l}</label><strong>${v}</strong></div>`).join('');
  return mcoCard()+`<div class="section">${metrics(s)}</div>`+progress(s)+`<div class="section">${moCoverageCard(moCoverage(items,s.r),s)}</div><section class="card section"><div class="row"><h2>Patrimônio histórico</h2><span class="tag">Separado da nova base</span></div><div class="grid four section">${hist}</div></section>`;
 };
})();
