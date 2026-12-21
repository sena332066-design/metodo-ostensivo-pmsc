/* Revisões: camada visual futurista. Apenas leitura; não altera dados nem regras. */
(function(){
'use strict';
const screen=document.getElementById('screen'),head=document.getElementById('heading');
if(!screen||!head)return;
const obs=new MutationObserver(enhance);
function watch(){obs.observe(screen,{childList:true,subtree:true});obs.observe(head,{childList:true,characterData:true,subtree:true})}
function count(el){
 const n=Number(el.dataset.n),suf=el.dataset.s||'';
 if(!Number.isFinite(n)||n<=0){el.textContent='0'+suf;return}
 const t0=performance.now();
 (function f(t){const k=Math.min(1,(t-t0)/900);el.textContent=Math.round(n*(1-Math.pow(1-k,3))).toLocaleString('pt-BR')+suf;if(k<1)requestAnimationFrame(f)})(t0);
}
function stamp(){try{return records.length+'/'+version}catch(e){return ''}}
function buildHud(){
 try{
  const t=today(),d=new Date();d.setDate(d.getDate()-6);
  const lim=d.toLocaleDateString('sv-SE'),subj=new Set();
  let all=0,hoje=0,sete=0;
  for(const x of records){const r=x.r||0;all+=r;if(r>0)subj.add(x.subject);if(x.date===t)hoje+=r;if(x.date>=lim)sete+=r}
  const defs=[['Revisões hoje',hoje,''],['Últimos 7 dias',sete,''],['Total de revisões',all,''],['Assuntos revisados',subj.size,'/'+BASE.length]];
  const hud=document.createElement('div');hud.className='rv-hud bx-hud';hud.dataset.stamp=stamp();
  defs.forEach(([label,n,suf])=>{
   const c=document.createElement('div');c.className='bx-chip';
   const l=document.createElement('label');l.textContent=label;
   const v=document.createElement('strong');v.dataset.n=String(n);v.dataset.s=suf;v.textContent='0'+suf;
   c.append(l,v);hud.append(c);
  });
  return hud;
 }catch(e){return null}
}
function enhance(){
 obs.disconnect();
 try{
  const on=(head.textContent||'').trim()==='Revisões';
  screen.classList.toggle('rv-live',on);
  if(!on)return;
  const old=screen.querySelector('.rv-hud');
  if(!old||old.dataset.stamp!==stamp()){
   const h=buildHud();
   if(h){if(old)old.remove();screen.insertBefore(h,screen.firstChild);h.querySelectorAll('[data-n]').forEach(count)}
  }
  screen.querySelectorAll('.history tbody tr').forEach((tr,i)=>{if(tr.dataset.rv)return;tr.dataset.rv='1';tr.style.setProperty('--i',String(i))});
 }finally{watch()}
}
watch();
enhance();
})();
