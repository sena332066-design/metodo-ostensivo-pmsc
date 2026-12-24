(function(){
'use strict';
var NAME='Início/Ciclo',OLD='Painel Geral';
var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var queued=false;
function swap(root){
var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),n;
while((n=w.nextNode())){if(n.nodeValue.trim()===OLD)n.nodeValue=n.nodeValue.replace(OLD,NAME)}
}
function pad(n){return n<10?'0'+n:''+n}
function status(d){
var intro=d.querySelector('.holo-intro');
if(!intro||intro.querySelector('.ic-status'))return;
/* Relógio limpo alinhado à direita no topo da área de comando */
var s=document.createElement('div');
s.className='ic-status';
s.innerHTML='<b class="ic-clock"></b>';
intro.insertBefore(s,intro.firstChild);
var c=s.querySelector('.ic-clock');
function upd(){var t=new Date();c.textContent=pad(t.getHours())+':'+pad(t.getMinutes())+':'+pad(t.getSeconds())}
upd();
var id=setInterval(function(){if(!c.isConnected){clearInterval(id);return}if(!document.hidden)upd()},1000);

/* Atualização dos textos de comando, quebra do título e brasão da PMSC */
var eyebrow=intro.querySelector('.eyebrow');
if(eyebrow)eyebrow.textContent='CENTRO DE COMANDO';

var title=intro.querySelector('.holo-title');
if(title){
 title.innerHTML='Sua próxima conquista<br>começa aqui.';
 title.style.fontSize='clamp(22px, 5.8vw, 32px)';
 title.style.lineHeight='1.25';
}

/* Onde estava BASE 179 no cabeçalho superior: entra o slogan */
var brandSub=document.querySelector('#app aside .brand-sub, .app-toolbar .eyebrow');
if(brandSub&&brandSub.textContent.includes('BASE 179')){
 brandSub.textContent=brandSub.textContent.replace('BASE 179','PREPARAÇÃO EXCLUSIVA PARA A PMSC');
}

/* Inclusão do brasão da PMSC ao lado da logo oficial na página Início */
var asideBrand=document.querySelector('#app aside .brand');
if(asideBrand&&!asideBrand.parentNode.querySelector('.pmsc-brand')){
 var wrapper=asideBrand.parentNode;
 asideBrand.style.maxHeight='42px';
 asideBrand.style.width='auto';
 asideBrand.style.objectFit='contain';
 asideBrand.style.objectPosition='0 0';
 var pmscImg=document.createElement('img');
 pmscImg.className='pmsc-brand';
 pmscImg.src='logo-pmsc.svg';
 pmscImg.alt='Brasão PMSC';
 pmscImg.style.cssText='height:42px;width:auto;margin-left:14px;display:inline-block;vertical-align:middle;filter:drop-shadow(0 0 6px rgba(0,0,0,0.5));';
 asideBrand.insertAdjacentElement('afterend',pmscImg);
}
}
function enhance(){
queued=false;
var nav=document.getElementById('nav'),h=document.getElementById('heading');
if(nav)swap(nav);
if(h)swap(h);
var d=document.querySelector('#screen .holo-dashboard');
if(!d||d.getAttribute('data-ic'))return;
d.setAttribute('data-ic','1');
status(d);
if(reduce)return;
d.classList.add('ic-in');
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
