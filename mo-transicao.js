/* Transições futuristas. Apenas visual; não altera dados nem regras. */
(function(){
'use strict';
if(window.__moTr)return;window.__moTr=1;
const d=document,root=d.documentElement;
function ready(f){if(d.body)f();else d.addEventListener('DOMContentLoaded',f)}
ready(function(){
 const screen=d.getElementById('screen'),head=d.getElementById('heading'),nav=d.getElementById('nav');
 function replay(el,cls){if(!el)return;el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls);el.addEventListener('animationend',function f(e){if(e.target!==el)return;el.classList.remove(cls);el.removeEventListener('animationend',f)})}
 function sweep(){
  const bar=d.createElement('div');bar.className='mo-sweep';
  const a=d.querySelector('#app>aside');
  bar.style.top=(a?Math.max(0,Math.round(a.getBoundingClientRect().bottom)):0)+'px';
  d.body.appendChild(bar);
  bar.addEventListener('animationend',()=>bar.remove());
  setTimeout(()=>bar.remove(),1200);
 }
 if(screen&&head){
  let last=(head.textContent||'').trim(),t=0;
  new MutationObserver(function(){
   const now=(head.textContent||'').trim();
   if(!now||now===last)return;
   last=now;
   cancelAnimationFrame(t);
   t=requestAnimationFrame(function(){replay(screen,'mo-in');replay(head,'mo-head-in');sweep()});
  }).observe(head,{childList:true,characterData:true,subtree:true});
 }
 if(nav){
  nav.addEventListener('pointerdown',function(e){
   const b=e.target.closest&&e.target.closest('button');
   if(!b||!nav.contains(b))return;
   const r=b.getBoundingClientRect();
   b.style.setProperty('--rx',(e.clientX-r.left)+'px');
   b.style.setProperty('--ry',(e.clientY-r.top)+'px');
   b.classList.remove('mo-ping');void b.offsetWidth;b.classList.add('mo-ping');
   setTimeout(()=>b.classList.remove('mo-ping'),700);
  },true);
 }
 d.addEventListener('click',function(e){
  const a=e.target.closest&&e.target.closest('a[href]');
  if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||a.target||a.hasAttribute('download'))return;
  let u;try{u=new URL(a.href,location.href)}catch(x){return}
  if(u.origin!==location.origin||u.pathname===location.pathname)return;
  e.preventDefault();
  root.classList.add('mo-leaving');
  setTimeout(()=>{location.href=u.href},230);
 },false);
 window.addEventListener('pageshow',function(e){if(e.persisted)root.classList.remove('mo-leaving')});
 window.addEventListener('beforeunload',function(){root.classList.add('mo-leaving')});
});
})();
