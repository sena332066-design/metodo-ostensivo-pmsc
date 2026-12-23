(function(){
'use strict';
var f=document.getElementById('nxAndroid');
if(!f)return;
var b=document.createElement('div');
b.className='nx3-say';
b.setAttribute('role','status');
b.setAttribute('aria-live','polite');
b.innerHTML='<button type="button" class="nx3-x" aria-label="Fechar">×</button><p class="nx3-t"></p><div class="nx3-nav"><button type="button" class="nx3-pv" aria-label="Informação anterior">‹</button><span class="nx3-n"></span><button type="button" class="nx3-nx" aria-label="Próxima informação">›</button></div>';
f.appendChild(b);
var tx=b.querySelector('.nx3-t'),nn=b.querySelector('.nx3-n'),nav=b.querySelector('.nx3-nav');
var items=[],cur=0,t1,t2;
function clamp(v){return Math.max(-1,Math.min(1,v))}
function txt(id){var n=document.getElementById(id);return n?n.textContent.replace(/\s+/g,' ').trim():''}
function clip(s,n){return s.length>n?s.slice(0,n-1).trim()+'…':s}
function collect(){
var a=[],seen={};
function add(s){s=clip((s||'').replace(/\s+/g,' ').trim(),150);if(!s||s==='—'||/^(Consultando|Conectando|Carregando)/.test(s)||seen[s])return;seen[s]=1;a.push(s)}
add(txt('nxScanMessage')||txt('nxAndroidStatus'));
add(txt('nxScanTime'));
var c=txt('nxAlertCount');
if(c)add('Alertas das normas: '+c);
var info=document.getElementById('nxInfo');
if(info){var ls=info.querySelectorAll('p,li');if(ls.length){for(var i=0;i<ls.length&&a.length<6;i++)add(ls[i].textContent)}else add(info.textContent)}
if(!a.length)a.push('Policial Nexus em espera.');
return a.slice(0,6)
}
function show(){
if(cur<0)cur=items.length-1;
if(cur>=items.length)cur=0;
tx.textContent=items[cur];
nn.textContent=(cur+1)+'/'+items.length;
nav.hidden=items.length<2;
b.classList.add('on')
}
function hide(){b.classList.remove('on')}
b.addEventListener('click',function(e){
e.stopPropagation();
if(e.target.closest('.nx3-x'))hide();
else if(e.target.closest('.nx3-nx')){cur++;show()}
else if(e.target.closest('.nx3-pv')){cur--;show()}
});
document.addEventListener('keydown',function(e){if(e.key==='Escape')hide()});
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
var open=b.classList.contains('on');
items=collect();
if(open)cur++;else cur=0;
show();
clearTimeout(t1);clearTimeout(t2);
t1=setTimeout(function(){f.style.removeProperty('--hx');f.style.removeProperty('--hy');f.style.removeProperty('--hr')},1600);
t2=setTimeout(function(){f.classList.remove('nx3-alert')},3200);
});
})();
