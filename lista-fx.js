/* Entrada em cascata no Painel Geral, Questões e Núcleo de Estudo. A animação fica no CSS, como na BASE 179. */
(function(){
'use strict';
const screen=document.getElementById('screen'),head=document.getElementById('heading');
if(!screen||!head)return;
const st=document.createElement('div');st.className='lf-stamp';st.textContent='v 21/12 · lf6';st.setAttribute('aria-hidden','true');document.body.appendChild(st);
const ON=['Painel Geral','Início/Ciclo','Questões','Lançar Questões','Núcleo de Estudo','Aulas e Materiais'];
const io=('IntersectionObserver' in window)?new IntersectionObserver(function(es){es.forEach(function(e){if(!e.isIntersecting)return;const t=e.target;io.unobserve(t);t.classList.remove('lf-wait');t.classList.add('lf-seen')})},{rootMargin:'0px 0px -6% 0px',threshold:.05}):null;
const obs=new MutationObserver(enhance);
function watch(){obs.observe(screen,{childList:true,subtree:true});obs.observe(head,{childList:true,characterData:true,subtree:true})}
function enhance(){
 obs.disconnect();
 try{
  const on=ON.indexOf((head.textContent||'').trim())>=0;
  screen.classList.toggle('lf-live',on);
  if(!on)return;
  let i=0;
  screen.querySelectorAll('.card,.discipline,tbody tr').forEach(function(el){
   if(el.dataset.lf)return;
   el.dataset.lf='1';
   if(el.parentElement&&el.parentElement.closest('.lf-item'))return;
   el.classList.add('lf-item');
   el.style.setProperty('--i',String(Math.min(i,7)));
   if(io&&i>=6){el.classList.add('lf-wait');io.observe(el)}
   i++;
  });
 }finally{watch()}
}
watch();
enhance();
})();
