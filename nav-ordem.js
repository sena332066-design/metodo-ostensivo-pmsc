/* Ordem das abas do menu principal. So reordena os botoes na tela. */
(function(){
'use strict';
const nav=document.getElementById('nav');if(!nav)return;
const TXT=[['Aulas e Materiais',5],['Núcleo de Estudo',5],['Desempenho',6],['Início/Ciclo',0],['Painel Geral',0],['Assuntos 179',4],['BASE 179',4],['Registrar Revisão',3],['Revisões',3],['Lançar Questões',2],['Questões',2]];
function rank(b){
 if(b.hasAttribute('data-oq'))return 1;
 if(b.hasAttribute('data-me'))return 7;
 if(b.hasAttribute('data-gp'))return 8;
 if(b.hasAttribute('data-nx'))return 9;
 if(b.hasAttribute('data-oro'))return 10;
 const t=(b.textContent||'').trim();
 for(const k of TXT)if(t.indexOf(k[0])===0)return k[1];
 return 50}
let q=0;
const obs=new MutationObserver(()=>{if(!q)q=requestAnimationFrame(()=>{q=0;apply()})});
function apply(){
 const bs=[].slice.call(nav.children).filter(e=>e.tagName==='BUTTON');
 const sorted=bs.map((b,i)=>[b,i]).sort((x,y)=>rank(x[0])-rank(y[0])||x[1]-y[1]).map(x=>x[0]);
 if(sorted.every((b,i)=>b===bs[i]))return;
 obs.disconnect();
 try{sorted.forEach(b=>nav.appendChild(b))}finally{obs.observe(nav,{childList:true})}
}
obs.observe(nav,{childList:true});
apply();
})();
