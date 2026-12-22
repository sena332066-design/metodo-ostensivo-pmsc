/* Nexus: botoes de minimizar/expandir nos paineis. So exibicao; nao altera dados. */
(function(){
'use strict';
const nx=document.getElementById('nx');if(!nx)return;
const KEY='nx_min_';
function pid(p){const h=p.querySelector('.nx-head h2');return h?(h.id||h.textContent.trim()):null}
function store(p,m){const k=pid(p);if(!k)return;try{localStorage.setItem(KEY+k,m?'1':'0')}catch(e){}}
function setMin(p,m){
 p.classList.toggle('is-min',m);
 const b=p.querySelector('.nx-min'),h=p.querySelector('h2');
 if(b){b.setAttribute('aria-expanded',m?'false':'true');b.setAttribute('aria-label',(m?'Expandir ':'Minimizar ')+(h?h.textContent:'painel'))}
}
function panels(){return [].slice.call(nx.children).filter(function(e){return e.classList&&e.classList.contains('nx-panel')})}
function enhance(){
 panels().forEach(function(p){
  const head=[].slice.call(p.children).find(function(e){return e.classList.contains('nx-head')});
  if(!head||p.dataset.nxc)return;
  p.dataset.nxc='1';
  const b=document.createElement('button');b.type='button';b.className='nx-min';
  head.appendChild(b);
  const flip=function(){const m=!p.classList.contains('is-min');setMin(p,m);store(p,m)};
  b.addEventListener('click',function(e){e.stopPropagation();flip()});
  head.addEventListener('click',function(e){if(e.target.closest('button,a,input,select'))return;flip()});
  let s=null;try{s=localStorage.getItem(KEY+pid(p))}catch(e){}
  setMin(p,s==='1');
 });
 toolbar();
}
function toolbar(){
 const list=panels();
 if(!list.length||nx.querySelector(':scope>.nx-toolbar'))return;
 const t=document.createElement('div');t.className='nx-toolbar';
 const mk=function(txt,m){const b=document.createElement('button');b.type='button';b.textContent=txt;b.addEventListener('click',function(){panels().forEach(function(p){if(!p.querySelector('.nx-min'))return;setMin(p,m);store(p,m)})});return b};
 t.append(mk('Recolher tudo',true),mk('Expandir tudo',false));
 nx.insertBefore(t,list[0]);
}
new MutationObserver(enhance).observe(nx,{childList:true});
enhance();
})();
