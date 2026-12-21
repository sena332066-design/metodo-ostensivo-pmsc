/* Mapa de Erros: efeitos visuais. Não altera dados nem regras. */
(function(){
'use strict';
const root=document.getElementById('mp');
if(!root)return;
const red=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches);
root.classList.add('mp-live');
const bg=document.createElement('div');bg.className='mp-bg';bg.setAttribute('aria-hidden','true');
document.body.insertBefore(bg,document.body.firstChild);
let first=true,busy=false;
function counters(){
 root.querySelectorAll('.mp-sm b.num').forEach(el=>{
  const n=parseInt(el.textContent,10);
  if(isNaN(n)||n===0)return;
  el.textContent='0';
  const t0=performance.now();
  (function f(t){const k=Math.min(1,(t-t0)/800);el.textContent=String(Math.round(n*(1-Math.pow(1-k,3))));if(k<1)requestAnimationFrame(f)})(t0)})}
function enhance(){
 if(!root.querySelector('.mp-sum'))return;
 root.querySelectorAll('.mp-grid').forEach(g=>{g.querySelectorAll('.mp-h').forEach((h,i)=>h.style.setProperty('--i',String(i)))});
 Array.from(root.children).forEach((c,i)=>c.style.setProperty('--k',String(i)));
 root.querySelectorAll('.mp-ln').forEach(p=>{try{const L=p.getTotalLength();p.style.setProperty('--len',String(L));p.style.strokeDasharray=String(L)}catch(e){}});
 root.querySelectorAll('.mp-rv').forEach(c=>{c.style.setProperty('--c',c.getAttribute('stroke-dasharray')||'0')});
 if(first){
  first=false;
  if(!red)counters();
  setTimeout(()=>root.classList.add('mp-fx-done'),3600)}}
new MutationObserver(()=>{if(busy)return;busy=true;requestAnimationFrame(()=>{busy=false;enhance()})}).observe(root,{childList:true});
enhance();
})();
