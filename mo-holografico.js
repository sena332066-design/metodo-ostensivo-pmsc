'use strict';
(()=>{
 const screen=document.getElementById('screen'),body=document.body,toggle=document.getElementById('holoMotion');
 if(!screen||!toggle)return;
 let paused=false;const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const syncMotion=()=>{const off=paused||reduced.matches;body.classList.toggle('holo-still',off);toggle.setAttribute('aria-pressed',String(off));toggle.disabled=reduced.matches;toggle.textContent=reduced.matches?'Efeitos reduzidos pelo sistema':paused?'Ativar efeitos':'Pausar efeitos';};
 toggle.addEventListener('click',()=>{paused=!paused;syncMotion()});reduced.addEventListener('change',syncMotion);
 document.addEventListener('visibilitychange',()=>body.classList.toggle('holo-background',document.hidden));syncMotion();
 const node=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text)e.textContent=text;return e};
 const observer=new MutationObserver(enhance);
 function enhance(){
  observer.disconnect();
  try{
   document.querySelectorAll('img.brand').forEach(img=>{if(img.getAttribute('src')!=='logo-turquesa.svg?v=1')img.setAttribute('src','logo-turquesa.svg?v=1')});
   const cycle=screen.querySelector(':scope > .mco-card'),isHome=!!cycle||!!screen.querySelector('.holo-dashboard');
   body.classList.toggle('holo-home',isHome);
   if(!cycle||!cycle.querySelector('.mco-wheel')||!cycle.querySelector('.mco-subject')||!cycle.querySelector('#mcoOpen'))return;
   const original=[...screen.children],dashboard=node('div','holo-dashboard'),intro=node('div','holo-intro');
   intro.append(node('p','eyebrow','MÉTODO OSTENSIVO / CENTRO DE COMANDO'),node('h2','holo-title','Sua próxima conquista começa aqui.'));
   const wheel=cycle.querySelector('.mco-wheel'),subject=cycle.querySelector('.mco-subject'),submit=cycle.querySelector('#mcoOpen'),legend=cycle.querySelector('.mco-legend');
   const mission=node('section','holo-mission'),stage=node('div','holo-stage'),visual=node('div','holo-orbital');
   mission.setAttribute('aria-label','Missão atual');mission.append(node('p','eyebrow','MISSÃO ATUAL'),subject,submit);
   if(cycle.lastElementChild?.classList.contains('row'))mission.append(cycle.lastElementChild);
   const deco=node('div','holo-decoration');deco.setAttribute('aria-hidden','true');
   for(let i=0;i<3;i++)deco.append(node('i','holo-ring holo-ring-'+i));
   for(let i=0;i<8;i++){const p=node('i','holo-particle');p.style.setProperty('--i',i);deco.append(p)}
   visual.append(deco,wheel);stage.append(visual);if(legend)stage.append(legend);
   cycle.classList.add('holo-hero');cycle.append(stage,mission);dashboard.append(intro,cycle);
   const analysis=node('div','holo-analysis');
   original.filter(e=>e!==cycle).forEach((e,i)=>{if(i===0&&e.querySelector('.grid.four')){e.classList.add('holo-metrics');dashboard.append(e)}else{e.classList.add('holo-analysis-item');analysis.append(e)}});
   dashboard.append(analysis);screen.append(dashboard);
  }finally{observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['src']})}
 }
 enhance();
})();
