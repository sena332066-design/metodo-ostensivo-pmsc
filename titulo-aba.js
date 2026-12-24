/* Bloco de titulo nas abas nativas (as que nao trazem titulo proprio). So exibicao. */
(function(){
'use strict';
const head=document.getElementById('heading'),screen=document.getElementById('screen');
if(!head||!screen||!screen.parentNode)return;
const ON=['Painel Geral','Início/Ciclo','Lançar Questões','Registrar Revisão','Assuntos 179','Desempenho','Aulas e Materiais'];
function upd(){
 const t=(head.textContent||'').trim();
 let b=document.getElementById('ta-head');
 if(ON.indexOf(t)<0){if(b)b.remove();return}
 const nome=t==='Painel Geral'?'Início/Ciclo':t;
 if(!b){
  b=document.createElement('div');b.id='ta-head';b.className='ta-head';
  const e=document.createElement('div');e.className='eyebrow';e.textContent='Método Ostensivo · Preparação exclusiva para a PMSC';
  const h=document.createElement('h2');h.className='ta-title';
  b.append(e,h);screen.parentNode.insertBefore(b,screen);
 }
 const h=b.querySelector('.ta-title');
 if(h&&h.textContent!==nome)h.textContent=nome;
 let o=b.querySelector('.ta-oro');
 if(nome==='Aulas e Materiais'){
  if(!o){o=document.createElement('button');o.type='button';o.className='ta-oro';o.textContent='Mini curso de Redação (ORO)';b.appendChild(o)}
 }else if(o){o.remove()}
}
new MutationObserver(upd).observe(head,{childList:true,characterData:true,subtree:true});
upd();
})();
