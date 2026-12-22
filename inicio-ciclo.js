(function(){
'use strict';
var NAME='Início/Ciclo',OLD='Painel Geral';
var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var queued=false;
function swap(root){
var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),n;
while((n=w.nextNode())){if(n.nodeValue.trim()===OLD)n.nodeValue=n.nodeValue.replace(OLD,NAME)}
}
function count(el){
var raw=el.textContent.trim();
if(!/^\d{1,3}(\.\d{3})*$/.test(raw))return;
var to=Number(raw.replace(/\./g,''));
if(!(to>0))return;
var t0=performance.now(),dur=900;
function tick(t){
var p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3);
if(p<1){el.textContent=Math.round(to*e).toLocaleString('pt-BR');requestAnimationFrame(tick)}else{el.textContent=raw}
}
requestAnimationFrame(tick);
}
function enhance(){
queued=false;
var nav=document.getElementById('nav'),h=document.getElementById('heading');
if(nav)swap(nav);
if(h)swap(h);
var d=document.querySelector('#screen .holo-dashboard');
if(!d||d.getAttribute('data-ic'))return;
d.setAttribute('data-ic','1');
if(reduce)return;
d.classList.add('ic-in');
d.querySelectorAll('.holo-metrics .metric strong').forEach(count);
}
function queue(){if(!queued){queued=true;requestAnimationFrame(enhance)}}
new MutationObserver(queue).observe(document.body,{childList:true,subtree:true,characterData:true});
queue();
})();
