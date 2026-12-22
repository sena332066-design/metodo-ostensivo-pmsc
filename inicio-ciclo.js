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
var t0=performance.now(),dur=1100;
function tick(t){
var p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3);
if(p<1){el.textContent=Math.round(to*e).toLocaleString('pt-BR');requestAnimationFrame(tick)}else{el.textContent=raw}
}
requestAnimationFrame(tick);
}
function pad(n){return n<10?'0'+n:''+n}
function status(d){
var intro=d.querySelector('.holo-intro');
if(!intro||intro.querySelector('.ic-status'))return;
var s=document.createElement('div');
s.className='ic-status';
s.innerHTML='<i class="ic-dot"></i><span>SISTEMA ATIVO</span><b class="ic-clock"></b>';
intro.insertBefore(s,intro.firstChild);
var c=s.querySelector('.ic-clock');
function upd(){var t=new Date();c.textContent=pad(t.getHours())+':'+pad(t.getMinutes())+':'+pad(t.getSeconds())}
upd();
var id=setInterval(function(){if(!c.isConnected){clearInterval(id);return}if(!document.hidden)upd()},1000);
}
function corners(d){
d.querySelectorAll('.holo-hero,.holo-mission,.holo-metrics .card,.holo-analysis .card').forEach(function(t){
if(t.querySelector(':scope>.ic-hud'))return;
var i=document.createElement('i');i.className='ic-hud';i.setAttribute('aria-hidden','true');t.appendChild(i);
});
}
function enhance(){
queued=false;
var nav=document.getElementById('nav'),h=document.getElementById('heading');
if(nav)swap(nav);
if(h)swap(h);
var d=document.querySelector('#screen .holo-dashboard');
if(!d||d.getAttribute('data-ic'))return;
d.setAttribute('data-ic','1');
corners(d);
status(d);
if(reduce)return;
d.classList.add('ic-in');
d.querySelectorAll('.holo-metrics strong').forEach(count);
}
function queue(){if(!queued){queued=true;requestAnimationFrame(enhance)}}
new MutationObserver(queue).observe(document.body,{childList:true,subtree:true,characterData:true});
if(!reduce){
document.addEventListener('pointerdown',function(e){
var b=e.target.closest&&e.target.closest('.holo-dashboard .primary,.holo-dashboard .button');
if(!b)return;
var r=b.getBoundingClientRect(),s=document.createElement('span'),z=Math.max(r.width,r.height)*2;
s.className='ic-ripple';
s.style.cssText='width:'+z+'px;height:'+z+'px;left:'+(e.clientX-r.left-z/2)+'px;top:'+(e.clientY-r.top-z/2)+'px';
b.appendChild(s);
setTimeout(function(){s.remove()},700);
},{passive:true});
}
queue();
})();
