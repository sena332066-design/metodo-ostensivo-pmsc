/* Entrada suave nas telas Painel Geral, Questões e Núcleo de Estudo. Apenas visual. */
(function(){
'use strict';
const screen=document.getElementById('screen'),head=document.getElementById('heading');
if(!screen||!head)return;
const st=document.createElement('div');st.className='lf-stamp';st.textContent='v 21/12 · lf5';st.setAttribute('aria-hidden','true');document.body.appendChild(st);
const ON=['Painel Geral','Questões','Núcleo de Estudo'];
const EASE='cubic-bezier(.22,.8,.3,1)';
function pop(el){
 if(!el.animate)return;
 const i=Number(el.dataset.lfi)||0;
 if(el.classList.contains('fill')){
  el.animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],{duration:450,delay:80,easing:EASE,fill:'backwards'});
 }else{
  el.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:240,delay:i*20,easing:EASE,fill:'backwards'});
 }
}
const io=('IntersectionObserver' in window)?new IntersectionObserver(es=>{es.forEach(e=>{if(!e.isIntersecting)return;io.unobserve(e.target);pop(e.target)})},{threshold:.05}):null;
let q=0;
const obs=new MutationObserver(()=>{if(!q)q=requestAnimationFrame(()=>{q=0;enhance()})});
function watch(){obs.observe(screen,{childList:true,subtree:true});obs.observe(head,{childList:true,characterData:true,subtree:true})}
function enhance(){
 obs.disconnect();
 try{
  const on=ON.indexOf((head.textContent||'').trim())>=0;
  screen.classList.toggle('lf-live',on);
  if(!on)return;
  let i=0;
  screen.querySelectorAll('.card,.discipline,tbody tr,.fill').forEach(el=>{
   if(el.dataset.lf)return;
   el.dataset.lf='1';el.dataset.lfi=String(Math.min(i++,5));
   if(io)io.observe(el);else pop(el);
  });
 }finally{watch()}
}
watch();
enhance();
})();
