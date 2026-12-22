/* Policial Nexus: orbitas, particulas, olhar e toque do robo. Somente visual. */
(function(){
'use strict';
var f=document.querySelector('.nx-figure');
if(!f)return;
var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function add(tag,cls,css){var e=document.createElement(tag);e.className=cls;if(css)e.style.cssText=css;f.appendChild(e);return e}
function orbit(t,s,w,rev){
 var o=add('div','nx-orbit','--t:'+t+';width:'+w+';margin:-'+(parseFloat(w)/2)+'% 0 0 -'+(parseFloat(w)/2)+'%');
 var i=document.createElement('i');i.style.setProperty('--s',s);if(rev)i.style.animationDirection='reverse';o.appendChild(i);
}
orbit('-18deg','13s','96%',false);
orbit('26deg','19s','76%',true);
if(!reduce){
 for(var k=0;k<16;k++){
  add('span','nx-sp','left:'+(14+Math.random()*72).toFixed(1)+'%;top:'+(40+Math.random()*52).toFixed(1)+'%;--d:'+(3+Math.random()*3).toFixed(1)+'s;--l:-'+(Math.random()*5).toFixed(1)+'s');
 }
}
var last=0,pend=false,nx=0,ny=0;
function look(dx,dy){
 f.style.setProperty('--ex',(dx*4).toFixed(2)+'px');
 f.style.setProperty('--ey',(dy*3).toFixed(2)+'px');
 f.style.setProperty('--px',(dx*6).toFixed(2)+'px');
 f.style.setProperty('--py',(dy*4).toFixed(2)+'px');
 f.style.setProperty('--hr',(dx*5).toFixed(2)+'deg');
}
function clamp(v){return Math.max(-1,Math.min(1,v))}
function onMove(x,y){
 last=Date.now();nx=x;ny=y;
 if(pend)return;pend=true;
 requestAnimationFrame(function(){
  pend=false;
  var r=f.getBoundingClientRect();
  look(clamp((nx-(r.left+r.width/2))/(window.innerWidth/2)),clamp((ny-(r.top+r.height/2))/(window.innerHeight/2)));
 });
}
if(!reduce){
 window.addEventListener('pointermove',function(e){onMove(e.clientX,e.clientY)},{passive:true});
 window.addEventListener('touchmove',function(e){var t=e.touches&&e.touches[0];if(t)onMove(t.clientX,t.clientY)},{passive:true});
 setInterval(function(){
  if(document.hidden||Date.now()-last<3000)return;
  look((Math.random()-.5)*1.4,(Math.random()-.5)*1.0);
 },2600);
}
f.addEventListener('click',function(){
 if(reduce)return;
 var s=add('div','nx-shock');
 f.classList.add('hit');
 setTimeout(function(){f.classList.remove('hit');if(s.parentNode)s.parentNode.removeChild(s)},900);
});
})();
