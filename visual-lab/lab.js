'use strict';
const root=document.documentElement,profile=document.getElementById('profile'),nodes=[...document.querySelectorAll('[data-preview]')],mq=matchMedia('(prefers-reduced-motion: reduce)');
function apply(){root.dataset.smo=document.hidden||mq.matches?'off':profile.value}
function enter(e){if(!document.hidden)e.classList.add('svo-visible')}
const io='IntersectionObserver'in window?new IntersectionObserver(es=>{for(const x of es)if(x.isIntersecting){io.unobserve(x.target);enter(x.target)}},{threshold:.08}):null;
function observe(){nodes.forEach(e=>io?io.observe(e):enter(e))}
function replay(){nodes.forEach(e=>e.classList.remove('svo-visible'));io?.disconnect();requestAnimationFrame(()=>requestAnimationFrame(observe))}
profile.onchange=()=>{apply();replay()};mq.addEventListener('change',apply);
document.addEventListener('visibilitychange',()=>{apply();if(document.hidden){io?.disconnect();nodes.forEach(e=>e.classList.remove('svo-visible'))}else observe()});
document.getElementById('replay').onclick=replay;
document.getElementById('toggle').onclick=e=>e.currentTarget.setAttribute('aria-pressed',String(e.currentTarget.getAttribute('aria-pressed')!=='true'));
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-tab]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));document.getElementById('tabinfo').textContent=b.dataset.tab+' — exemplo fictício.'});
const dialog=document.getElementById('detail');document.getElementById('open').onclick=()=>dialog.showModal();document.getElementById('close').onclick=()=>dialog.close();
window.addEventListener('pagehide',()=>io?.disconnect());apply();observe();