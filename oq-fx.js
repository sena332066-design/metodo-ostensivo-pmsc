/* Questões Ostensivas: camada visual futurista. Não altera dados nem regras. */
(function(){
'use strict';
const root=document.getElementById('oq');
if(!root)return;
let q=0;
const obs=new MutationObserver(()=>{if(!q)q=requestAnimationFrame(()=>{q=0;enhance()})});
function watch(){obs.observe(root,{childList:true,subtree:true})}
function parse(s){
 const m=/^(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d+))?(%?)$/.exec((s||'').trim());
 if(!m)return null;
 return {n:parseFloat(m[1].replace(/\./g,'')+(m[2]?'.'+m[2]:'')),dec:m[2]?m[2].length:0,suf:m[3]};
}
function count(el,node){
 if(el.dataset.oc)return;
 const p=parse(node.nodeValue);if(!p||p.n<=0)return;
 el.dataset.oc='1';
 const t0=performance.now();
 (function f(t){const k=Math.min(1,(t-t0)/900),e=1-Math.pow(1-k,3);node.nodeValue=(p.n*e).toLocaleString('pt-BR',{minimumFractionDigits:p.dec,maximumFractionDigits:p.dec})+p.suf;if(k<1)requestAnimationFrame(f)})(t0);
}
function enhance(){
 obs.disconnect();
 try{
  let i=0;
  root.querySelectorAll('.card,.discipline,.oq-alert').forEach(el=>{if(el.dataset.oq)return;el.dataset.oq='1';el.style.setProperty('--i',String(Math.min(i++,14)))});
  root.querySelectorAll('.oq-count').forEach(el=>{const n=el.firstChild;if(n&&n.nodeType===3)count(el,n)});
  root.querySelectorAll('.oq-stats b.num').forEach(el=>{const n=el.firstChild;if(n&&n.nodeType===3&&!el.children.length)count(el,n)});
 }finally{watch()}
}
watch();
enhance();
})();
