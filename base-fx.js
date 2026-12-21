/* BASE 179: camada visual futurista. Apenas leitura; não altera dados nem regras. */
(function(){
'use strict';
const screen=document.getElementById('screen');
if(!screen)return;
const PAL=['#3cf5cf','#4fd8ff','#3a9bff','#6f8bff','#8a7dff','#b07cff','#2fe0a0','#7ff0ff','#4aa8ff'];
const obs=new MutationObserver(enhance);
const io='IntersectionObserver' in window?new IntersectionObserver(function(es){es.forEach(function(e){if(!e.isIntersecting)return;const t=e.target;io.unobserve(t);t.classList.remove('bx-wait');t.classList.add('bx-seen')})},{rootMargin:'0px 0px -6% 0px',threshold:.05}):null;
function count(el){
 const n=Number(el.dataset.n),suf=el.dataset.s||'';
 if(!Number.isFinite(n)||n<=0){el.textContent='0'+suf;return}
 const t0=performance.now();
 (function f(t){const k=Math.min(1,(t-t0)/900);el.textContent=Math.round(n*(1-Math.pow(1-k,3))).toLocaleString('pt-BR')+suf;if(k<1)requestAnimationFrame(f)})(t0);
}
function buildHud(){
 try{
  const items=BASE.map(x=>stat(x.id)),s=stats(records);
  const rev=items.filter(x=>x.r>0).length,low=items.filter(x=>x.q>0&&x.p<95).length;
  const defs=[['Assuntos revisados',rev,'/'+BASE.length,null,false],['Questões',s.q,'',null,false],['Desempenho geral',null,'',pct(s.p),false],['Abaixo de 95%',low,'',null,low>0]];
  const hud=document.createElement('div');hud.className='bx-hud';
  defs.forEach(([label,n,suf,text,warn])=>{
   const c=document.createElement('div');c.className='bx-chip'+(warn?' warn':'');
   const l=document.createElement('label');l.textContent=label;
   const v=document.createElement('strong');
   if(text!==null){v.textContent=text}else{v.dataset.n=String(n);v.dataset.s=suf;v.textContent='0'+suf}
   c.append(l,v);hud.append(c);
  });
  return hud;
 }catch(e){return null}
}
function decorate(tr,i){
 if(tr.dataset.bx)return;
 const tds=tr.children;
 if(tds.length<5)return;
 tr.dataset.bx='1';
 tr.style.setProperty('--i',String(i));
 if(io&&i>=8){tr.classList.add('bx-wait');io.observe(tr)}
 const tag=tds[1].querySelector('.tag');
 let idx=-1;
 try{idx=tag?DISC.indexOf(tag.textContent.trim()):-1}catch(e){}
 if(idx<0)idx=i%PAL.length;
 tr.style.setProperty('--dc',PAL[idx%PAL.length]);
 const cell=tds[4],p=parseFloat(cell.textContent.replace('%','').replace(/\./g,'').replace(',','.'));
 if(Number.isFinite(p)){
  const v=Math.max(0,Math.min(100,p));
  cell.classList.add(p>=100?'bx-ok':p>=95?'bx-meta':'bx-low');
  const bar=document.createElement('i');bar.className='bx-bar';
  const fill=document.createElement('b');fill.style.setProperty('--p',String(v));
  bar.append(fill);cell.append(bar);
 }
}
function enhance(){
 const rows=document.getElementById('rows');
 if(!rows)return;
 const card=rows.closest('section.card');
 if(!card)return;
 obs.disconnect();
 try{
  card.classList.add('bx-live');
  if(!card.querySelector('.bx-scan')){
   const scan=document.createElement('div');scan.className='bx-scan';scan.setAttribute('aria-hidden','true');
   card.insertBefore(scan,card.firstChild);
  }
  if(!card.querySelector('.bx-hud')){
   const hud=buildHud();
   if(hud){card.insertBefore(hud,card.querySelector('.toolbar'));hud.querySelectorAll('[data-n]').forEach(count)}
  }
  Array.from(rows.children).forEach((tr,i)=>decorate(tr,i));
 }finally{obs.observe(screen,{childList:true,subtree:true})}
}
obs.observe(screen,{childList:true,subtree:true});
enhance();
})();
