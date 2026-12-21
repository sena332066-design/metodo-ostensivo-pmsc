/* Cascata futurista nas telas Painel Geral, Questões e Núcleo de Estudo. Apenas visual. */
(function(){
'use strict';
const screen=document.getElementById('screen'),head=document.getElementById('heading');
if(!screen||!head)return;
const st=document.createElement('div');st.className='lf-stamp';st.textContent='v 21/12 · lf2';st.setAttribute('aria-hidden','true');document.body.appendChild(st);
const ON=['Painel Geral','Questões','Núcleo de Estudo'];
let q=0;
const obs=new MutationObserver(()=>{if(!q)q=requestAnimationFrame(()=>{q=0;enhance()})});
function watch(){obs.observe(screen,{childList:true,subtree:true});obs.observe(head,{childList:true,characterData:true,subtree:true})}
function parse(el){
 const m=/^(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d+))?(%?)$/.exec((el.textContent||'').trim());
 if(!m)return null;
 return {n:parseFloat(m[1].replace(/\./g,'')+(m[2]?'.'+m[2]:'')),dec:m[2]?m[2].length:0,suf:m[3]};
}
function count(el){
 if(el.dataset.lc)return;
 const p=parse(el);if(!p||p.n<=0)return;
 el.dataset.lc='1';
 const t0=performance.now();
 (function f(t){const k=Math.min(1,(t-t0)/900),e=1-Math.pow(1-k,3);el.textContent=(p.n*e).toLocaleString('pt-BR',{minimumFractionDigits:p.dec,maximumFractionDigits:p.dec})+p.suf;if(k<1)requestAnimationFrame(f)})(t0);
}
function enhance(){
 obs.disconnect();
 try{
  const on=ON.indexOf((head.textContent||'').trim())>=0;
  screen.classList.toggle('lf-live',on);
  if(!on)return;
  let i=0;
  screen.querySelectorAll('.card,.discipline,.metric,tbody tr').forEach(el=>{if(el.dataset.lf)return;el.dataset.lf='1';el.style.setProperty('--i',String(Math.min(i++,14)))});
  screen.querySelectorAll('.metric strong').forEach(count);
 }finally{watch()}
}
watch();
enhance();
})();
