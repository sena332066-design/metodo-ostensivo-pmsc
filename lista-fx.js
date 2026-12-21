/* Cascata futurista nas telas Painel Geral, Questões e Núcleo de Estudo. Apenas visual. */
(function(){
'use strict';
const screen=document.getElementById('screen'),head=document.getElementById('heading');
if(!screen||!head)return;
const st=document.createElement('div');st.className='lf-stamp';st.textContent='v 21/12 · lf3';st.setAttribute('aria-hidden','true');document.body.appendChild(st);
const ON=['Painel Geral','Questões','Núcleo de Estudo'];
const EASE='cubic-bezier(.2,.8,.2,1)';
function pop(el){
 if(!el.animate)return;
 const i=Number(el.dataset.lfi)||0;
 if(el.classList.contains('fill')){
  el.animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],{duration:1000,delay:200+i*40,easing:EASE,fill:'backwards'});
 }else{
  el.animate([{opacity:0,transform:'translateY(28px) scale(.96)',filter:'brightness(2) drop-shadow(0 0 12px #20e3d0)'},{opacity:1,transform:'none',filter:'none'}],{duration:650,delay:i*70,easing:EASE,fill:'backwards'});
 }
}
const io=('IntersectionObserver' in window)?new IntersectionObserver(es=>{es.forEach(e=>{if(!e.isIntersecting)return;io.unobserve(e.target);pop(e.target)})},{threshold:.05}):null;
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
  screen.querySelectorAll('.card,.discipline,.metric,tbody tr,.fill').forEach(el=>{
   if(el.dataset.lf)return;
   el.dataset.lf='1';el.dataset.lfi=String(Math.min(i++,12));
   if(io)io.observe(el);else pop(el);
  });
  screen.querySelectorAll('.metric strong').forEach(count);
 }finally{watch()}
}
watch();
enhance();
})();
