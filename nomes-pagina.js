/* Nomes novos nos titulos das telas embutidas e na aba do navegador. So troca o texto exibido. */
(function(){
'use strict';
const M={'Questões Ostensivas':'Resolver Questões','Painel de Graduações':'Graduações'};
function run(){
 document.querySelectorAll('h1').forEach(function(h){const t=h.textContent.trim();if(Object.prototype.hasOwnProperty.call(M,t))h.textContent=M[t]});
 for(const k in M){if(document.title.indexOf(k)===0){document.title=document.title.replace(k,M[k]);break}}
}
new MutationObserver(run).observe(document.documentElement,{childList:true,subtree:true});
run();
})();
