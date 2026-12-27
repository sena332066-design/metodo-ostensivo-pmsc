/* PVO-001 / minimização seletiva, exclusivamente apresentação. */
(function(){
'use strict';
if(window.MO_FOLD)return;
const d=document,sel='[data-mo-fold]',states=new Map(),mounted=new WeakMap();
let serial=0,queued=false;
const prefix='mo.ui.fold.v1:';
const icon='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 12h12"/><path class="mo-fold-plus" d="M12 6v12"/></svg>';
function read(key,initial){if(states.has(key))return states.get(key);let value=initial;try{const x=localStorage.getItem(prefix+key);if(x==='open'||x==='closed')value=x==='closed'}catch{}states.set(key,value);return value}
function write(key,closed){states.set(key,closed);try{localStorage.setItem(prefix+key,closed?'closed':'open')}catch{}}
function sync(el,entry,closed){
 el.classList.toggle('mo-fold-closed',closed);
 entry.button.setAttribute('aria-expanded',String(!closed));
 entry.button.setAttribute('aria-label',(closed?'Expandir ':'Minimizar ')+entry.label);
 entry.button.title=(closed?'Expandir ':'Minimizar ')+entry.label;
}
function mount(el){
 const key=el.dataset.moFold;if(!key||el.matches('details,form,dialog')||el.closest('dialog,form'))return;
 const head=el.firstElementChild;if(!head||head.matches('.mo-fold-toggle'))return;
 // First child is an explicitly reviewed heading, or a row containing one.
 if(!head.matches('h2,h3,.eyebrow,.row,.nx-head'))return;
 let entry=mounted.get(el);
 if(!entry||entry.head!==head||entry.button.parentElement!==el){
   if(entry&&entry.button.parentElement===el)entry.button.remove();
   const b=d.createElement('button');b.type='button';b.className='mo-fold-toggle';b.innerHTML=icon;
   const label=(head.querySelector('h2,h3')||head).textContent.trim();
   entry={head,button:b,label,key};mounted.set(el,entry);head.classList.add('mo-fold-head');el.classList.add('mo-fold-ready');
   el.append(b);
   b.addEventListener('click',()=>{const closed=!el.classList.contains('mo-fold-closed');write(key,closed);sync(el,entry,closed)});
 }
 const ids=[];for(const child of el.children){if(child===head||child===entry.button)continue;if(!child.id){let id;do{id='mo-fold-content-'+(++serial)}while(d.getElementById(id));child.id=id}ids.push(child.id)}
 const controls=ids.join(' ');if(entry.button.getAttribute('aria-controls')!==controls){if(controls)entry.button.setAttribute('aria-controls',controls);else entry.button.removeAttribute('aria-controls')}
 sync(el,entry,read(key,el.dataset.moFoldDefault==='closed'));
}
function scan(){queued=false;d.querySelectorAll(sel).forEach(mount)}
function schedule(){if(queued)return;queued=true;requestAnimationFrame(scan)}
function start(){scan();if(typeof MutationObserver==='function')new MutationObserver(records=>{if(records.some(r=>r.target.nodeType===1&&(r.target.matches(sel)||Array.from(r.addedNodes).some(n=>n.nodeType===1&&(n.matches(sel)||n.querySelector(sel))))))schedule()}).observe(d.body,{childList:true,subtree:true})}
window.MO_FOLD={scan};
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();