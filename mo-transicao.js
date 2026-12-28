/* Transições futuristas. Apenas visual; não altera dados nem regras. */
(function(){
'use strict';
if(window.__moTr)return;window.__moTr=1;
const d=document,root=d.documentElement,reduce=window.matchMedia('(prefers-reduced-motion: reduce)'),active=new WeakMap();
function ready(f){if(d.body)f();else d.addEventListener('DOMContentLoaded',f)}
ready(function(){
 const screen=d.getElementById('screen'),head=d.getElementById('heading'),nav=d.getElementById('nav');
 function replay(el,cls){if(!el)return;active.get(el)?.();if(reduce.matches){el.classList.remove(cls);return}el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls);let timer;const clear=()=>{clearTimeout(timer);el.removeEventListener('animationend',end);el.classList.remove(cls);active.delete(el)};const end=e=>{if(e.target===el)clear()};active.set(el,clear);el.addEventListener('animationend',end);timer=setTimeout(clear,1800)}
 function sweep(){
  if(reduce.matches)return;
  const bar=d.createElement('div');bar.className='mo-sweep';
  const a=d.querySelector('#app>aside');
  bar.style.top=(a?Math.max(0,Math.round(a.getBoundingClientRect().bottom)):0)+'px';
  d.body.appendChild(bar);
  bar.addEventListener('animationend',()=>bar.remove());
  setTimeout(()=>bar.remove(),1200);
 }

 /* Disparo garantido na abertura inicial do app */
 if(screen){
  requestAnimationFrame(function(){
   replay(screen,'mo-in');
  });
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
   if(reduce.matches||!b||!nav.contains(b))return;
   const r=b.getBoundingClientRect();
   b.style.setProperty('--rx',(e.clientX-r.left)+'px');
   b.style.setProperty('--ry',(e.clientY-r.top)+'px');
   b.classList.remove('mo-ping');void b.offsetWidth;b.classList.add('mo-ping');
   setTimeout(()=>b.classList.remove('mo-ping'),700);
  },true);
 }
 const aside=d.querySelector('#app>aside');
 if(nav&&aside){
  if(getComputedStyle(aside).position==='static')aside.style.position='relative';
  const g=d.createElement('div');g.className='mo-nav-glow';g.setAttribute('aria-hidden','true');aside.appendChild(g);
  let first=true,q=0;
  function place(){
   q=0;
   const b=nav.querySelector('button[aria-current=page]');
   if(!b){g.style.opacity='0';return}
   const a=aside.getBoundingClientRect(),r=b.getBoundingClientRect();
   if(!r.width||!r.height){g.style.opacity='0';return}
   if(first)g.style.transition='none';
   g.style.width=r.width+'px';g.style.height=r.height+'px';
   g.style.transform='translate('+(r.left-a.left)+'px,'+(r.top-a.top)+'px)';
   g.style.opacity='1';
   if(first){void g.offsetWidth;g.style.transition='';first=false}
  }
  function queue(){if(!q)q=requestAnimationFrame(place)}
  new MutationObserver(queue).observe(nav,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-current']});
  window.addEventListener('resize',queue);
  window.addEventListener('load',queue);
  queue();
 }
 d.addEventListener('click',function(e){
  const a=e.target.closest&&e.target.closest('a[href]');
  if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||a.target||a.hasAttribute('download'))return;
  let u;try{u=new URL(a.href,location.href)}catch(x){return}
  if(reduce.matches||u.origin!==location.origin||u.pathname===location.pathname)return;
  e.preventDefault();
  root.classList.add('mo-leaving');
  setTimeout(()=>{location.href=u.href},230);
 },false);
 window.addEventListener('pageshow',function(e){if(e.persisted)root.classList.remove('mo-leaving')});
 window.addEventListener('beforeunload',function(){if(!reduce.matches)root.classList.add('mo-leaving')});
});
})();
