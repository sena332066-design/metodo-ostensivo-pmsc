/* Desempenho: camada visual futurista. Apenas leitura; não altera dados nem regras. */
(function(){
'use strict';
const screen=document.getElementById('screen'),head=document.getElementById('heading');
if(!screen||!head)return;
let q=0;
const obs=new MutationObserver(()=>{if(!q)q=requestAnimationFrame(()=>{q=0;enhance()})});
function watch(){obs.observe(screen,{childList:true,subtree:true});obs.observe(head,{childList:true,characterData:true,subtree:true})}
function mk(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e}
function parse(el){
 const m=/^(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d+))?(%?)$/.exec((el.textContent||'').trim());
 if(!m)return null;
 return {n:parseFloat(m[1].replace(/\./g,'')+(m[2]?'.'+m[2]:'')),dec:m[2]?m[2].length:0,suf:m[3]};
}
function count(el){
 if(el.dataset.cnt)return;
 const p=parse(el);if(!p||p.n<=0)return;
 el.dataset.cnt='1';
 const t0=performance.now();
 (function f(t){const k=Math.min(1,(t-t0)/900),e=1-Math.pow(1-k,3);el.textContent=(p.n*e).toLocaleString('pt-BR',{minimumFractionDigits:p.dec,maximumFractionDigits:p.dec})+p.suf;if(k<1)requestAnimationFrame(f)})(t0);
}
function stamp(){try{return records.length+'/'+version}catch(e){return ''}}
function line(label,value){const d=mk('div','pf-line');d.append(mk('label','',label),mk('strong','',value));return d}
function build(){
 try{
  const s=stats(records),p=s.p;
  const per=DISC.map(d=>{const x=stats(records.filter(r=>{const t=topic(r.subject);return t&&t.disciplina===d}));return {d,p:x.p}}).filter(x=>x.p!==null).sort((a,b)=>b.p-a.p);
  const best=per[0],worst=per.length>1?per[per.length-1]:null;
  const box=mk('div','pf-box');box.dataset.stamp=stamp();
  const hero=mk('div','pf-hero pf-'+color(p));
  const ring=mk('div','pf-ring');
  const NS='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 120 120');svg.setAttribute('aria-hidden','true');
  const track=document.createElementNS(NS,'circle');track.setAttribute('class','pf-track');track.setAttribute('cx','60');track.setAttribute('cy','60');track.setAttribute('r','52');
  const arc=document.createElementNS(NS,'circle');arc.setAttribute('class','pf-arc');arc.setAttribute('cx','60');arc.setAttribute('cy','60');arc.setAttribute('r','52');
  arc.style.setProperty('--off',String(326.7*(1-(p||0)/100)));
  const tick=document.createElementNS(NS,'line');tick.setAttribute('class','pf-tick');tick.setAttribute('x1','104');tick.setAttribute('y1','60');tick.setAttribute('x2','118');tick.setAttribute('y2','60');tick.setAttribute('transform','rotate(342 60 60)');
  svg.append(track,arc,tick);
  ring.append(svg,mk('strong','pf-pct',p===null?'—':pct(p)));
  const side=mk('div','pf-side');
  side.append(line('Desempenho geral',status(p)+' · Meta 95%'),line('Acertos',fmt(s.a)+' de '+fmt(s.q)+' questões'),line('Melhor disciplina',best?best.d+' · '+pct(best.p):'—'),line('A reforçar',worst?worst.d+' · '+pct(worst.p):'—'));
  hero.append(ring,side);box.append(hero);
  return box;
 }catch(e){return null}
}
function enhance(){
 obs.disconnect();
 try{
  const on=(head.textContent||'').trim()==='Desempenho';
  screen.classList.toggle('pf-live',on);
  if(!on)return;
  const old=screen.querySelector('.pf-box');
  if(!old||old.dataset.stamp!==stamp()){
   const b=build();
   if(b){if(old)old.remove();screen.insertBefore(b,screen.firstChild)}
  }
  screen.querySelectorAll('.metric strong,.pf-pct').forEach(count);
  screen.querySelectorAll('.discipline,table tbody tr').forEach((el,i)=>{if(el.dataset.pf)return;el.dataset.pf='1';el.style.setProperty('--i',String(Math.min(i,14)))});
 }finally{watch()}
}
watch();
enhance();
})();
