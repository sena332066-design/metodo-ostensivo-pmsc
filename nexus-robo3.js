(function(){
'use strict';
var f=document.getElementById('nxAndroid');
if(!f)return;
var b=document.createElement('div');
b.className='nx3-say';
b.setAttribute('aria-live','polite');
f.appendChild(b);
var t1,t2;
function clamp(v){return Math.max(-1,Math.min(1,v))}
f.addEventListener('click',function(e){
var r=f.getBoundingClientRect();
if(!r.width)return;
var dx=clamp((e.clientX-(r.left+r.width/2))/(r.width/2));
var dy=clamp((e.clientY-(r.top+r.height*.3))/(r.height/2));
f.style.setProperty('--hx',(dx*10).toFixed(1)+'px');
f.style.setProperty('--hy',(dy*6).toFixed(1)+'px');
f.style.setProperty('--hr',(dx*9).toFixed(1)+'deg');
f.classList.remove('nx3-alert');
void f.offsetWidth;
f.classList.add('nx3-alert');
var s=document.querySelector('.nx-state span');
var st=document.getElementById('nxAndroidStatus');
var msg=(s&&s.textContent.trim())||(st&&st.textContent.trim())||'';
if(msg){b.textContent=msg;b.classList.add('on')}
clearTimeout(t1);clearTimeout(t2);
t1=setTimeout(function(){f.style.removeProperty('--hx');f.style.removeProperty('--hy');f.style.removeProperty('--hr')},1600);
t2=setTimeout(function(){f.classList.remove('nx3-alert');b.classList.remove('on')},3200);
});
})();
