/* Revisões: camada visual futurista. Apenas leitura; não altera dados nem regras. */
(function(){
'use strict';
const screen=document.getElementById('screen'),head=document.getElementById('heading');
if(!screen||!head)return;
let q=0;
const obs=new MutationObserver(()=>{if(!q)q=requestAnimationFrame(()=>{q=0;enhance()})});
function watch(){obs.observe(screen,{childList:true,subtree:true});obs.observe(head,{childList:true,characterData:true,subtree:true})}
function iso(d){return d.toLocaleDateString('sv-SE')}
function count(el){
 const n=Number(el.dataset.n),suf=el.dataset.s||'';
 if(!Number.isFinite(n)||n<=0){el.textContent='0'+suf;return}
 const t0=performance.now();
 (function f(t){const k=Math.min(1,(t-t0)/800);el.textContent=Math.round(n*(1-Math.pow(1-k,3))).toLocaleString('pt-BR')+suf;if(k<1)requestAnimationFrame(f)})(t0);
}
function stamp(){try{return records.length+'/'+version}catch(e){return ''}}
function isRev(){
 if(/revis/i.test(head.textContent||''))return true;
 for(const h of screen.querySelectorAll('h2'))if(/hist[oó]rico de revis/i.test(h.textContent||''))return true;
 return false;
}
function mk(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e}
function build(){
 try{
  const by={},subj=new Set();
  for(const x of records){const r=x.r||0;if(r>0){by[x.date]=(by[x.date]||0)+r;subj.add(x.subject)}}
  const now=new Date(),days=[];
  for(let i=6;i>=0;i--){const d=new Date(now);d.setDate(d.getDate()-i);const k=iso(d);days.push({k,v:by[k]||0,l:d.toLocaleDateString('pt-BR',{weekday:'short'}).replace('.','').slice(0,3)})}
  const hoje=days[6].v,sete=days.reduce((s,d)=>s+d.v,0),max=Math.max(1,...days.map(d=>d.v));
  let streak=0,c=new Date(now);
  if(!by[iso(c)])c.setDate(c.getDate()-1);
  while(by[iso(c)]){streak++;c.setDate(c.getDate()-1)}
  const box=mk('div','rv-box');box.dataset.stamp=stamp();
  const hud=mk('div','rv-hud bx-hud');
  [['Revisões hoje',hoje,''],['Últimos 7 dias',sete,''],['Assuntos revisados',subj.size,'/'+BASE.length],['Sequência (dias)',streak,'']].forEach(([l,n,s])=>{
   const ch=mk('div','bx-chip');const v=mk('strong','','0'+s);v.dataset.n=String(n);v.dataset.s=s;
   ch.append(mk('label','',l),v);hud.append(ch);
  });
  const wk=mk('div','rv-week');wk.setAttribute('aria-label','Revisões nos últimos 7 dias');
  days.forEach((d,i)=>{
   const col=mk('div','rv-day'+(i===6?' is-today':''));col.style.setProperty('--k',String(i));
   const bar=mk('div','rv-bar');bar.style.height=Math.max(3,Math.round(d.v/max*52))+'px';
   col.append(mk('em','',String(d.v)),bar,mk('span','',d.l));wk.append(col);
  });
  box.append(hud,wk);
  return box;
 }catch(e){return null}
}
function enhance(){
 obs.disconnect();
 try{
  const on=isRev();
  screen.classList.toggle('rv-live',on);
  if(!on)return;
  const old=screen.querySelector('.rv-box');
  if(!old||old.dataset.stamp!==stamp()){
   const b=build();
   if(b){if(old)old.remove();screen.insertBefore(b,screen.firstChild);b.querySelectorAll('[data-n]').forEach(count)}
  }
  screen.querySelectorAll('table tbody tr').forEach((tr,i)=>{if(tr.dataset.rv)return;tr.dataset.rv='1';tr.style.setProperty('--i',String(Math.min(i,14)))});
 }finally{watch()}
}
watch();
enhance();
})();
