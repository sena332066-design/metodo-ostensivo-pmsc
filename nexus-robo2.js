(function(){
'use strict';
var f=document.getElementById('nxAndroid');
if(!f)return;
var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var i,s;
if(!reduce){
for(i=0;i<14;i++){
s=document.createElement('span');
s.className='nxr2-sp';
s.setAttribute('aria-hidden','true');
s.style.left=(18+Math.random()*64)+'%';
s.style.top=(55+Math.random()*30)+'%';
s.style.setProperty('--d',(3+Math.random()*3).toFixed(2)+'s');
s.style.setProperty('--l',(-Math.random()*5).toFixed(2)+'s');
f.appendChild(s);
}
}
var last=0;
function look(cx,cy){
var r=f.getBoundingClientRect();
if(!r.width)return;
var dx=Math.max(-1,Math.min(1,(cx-(r.left+r.width/2))/(window.innerWidth/2)));
var dy=Math.max(-1,Math.min(1,(cy-(r.top+r.height/2))/(window.innerHeight/2)));
f.style.setProperty('--px',(dx*8).toFixed(1)+'px');
f.style.setProperty('--py',(dy*5).toFixed(1)+'px');
f.style.setProperty('--ry',(dx*7).toFixed(1)+'deg');
last=Date.now();
}
if(!reduce){
window.addEventListener('pointermove',function(e){look(e.clientX,e.clientY)},{passive:true});
window.addEventListener('touchmove',function(e){var t=e.touches&&e.touches[0];if(t)look(t.clientX,t.clientY)},{passive:true});
setInterval(function(){
if(Date.now()-last<2500)return;
var a=Math.random()*2-1,b=Math.random()*2-1;
f.style.setProperty('--px',(a*7).toFixed(1)+'px');
f.style.setProperty('--py',(b*4).toFixed(1)+'px');
f.style.setProperty('--ry',(a*6).toFixed(1)+'deg');
},2600);
}
f.addEventListener('click',function(){
var w=document.createElement('span');
w.className='nxr2-shock';
w.setAttribute('aria-hidden','true');
f.appendChild(w);
setTimeout(function(){if(w.parentNode)w.parentNode.removeChild(w)},950);
f.classList.remove('hit');
void f.offsetWidth;
f.classList.add('hit');
setTimeout(function(){f.classList.remove('hit')},750);
});
})();
