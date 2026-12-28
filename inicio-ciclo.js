(function(){
'use strict';
var reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
var screen=document.getElementById('screen');
var queued=false;
var clock=document.getElementById('moHeaderClock');
function updateClock(){if(clock&&!document.hidden){var t=new Date(),v=t.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});if(clock.firstChild)clock.firstChild.nodeValue=v;else clock.appendChild(document.createTextNode(v));clock.dateTime=t.toISOString()}}
updateClock();if(clock)setInterval(updateClock,1000);
document.addEventListener('visibilitychange',updateClock);
function enhance(){
queued=false;
var d=document.querySelector('#screen .holo-dashboard');
if(!d||d.getAttribute('data-ic'))return;
d.setAttribute('data-ic','1');
// Cabeçalho e marca são definidos no HTML, sem recortes ou duplicação.
if(reduce.matches)return;
d.classList.add('ic-in');
}
function queue(){if(!queued){queued=true;requestAnimationFrame(enhance)}}
if(screen)new MutationObserver(queue).observe(screen,{childList:true,subtree:true});
document.addEventListener('pointerdown',function(e){
if(reduce.matches)return;
var b=e.target.closest&&e.target.closest('.holo-dashboard .primary,.holo-dashboard .button');
if(!b)return;
var r=b.getBoundingClientRect(),s=document.createElement('span'),z=Math.max(r.width,r.height)*2;
s.className='ic-ripple';
s.style.cssText='width:'+z+'px;height:'+z+'px;left:'+(e.clientX-r.left-z/2)+'px;top:'+(e.clientY-r.top-z/2)+'px';
b.appendChild(s);
setTimeout(function(){s.remove()},700);
},{passive:true});
queue();
})();
