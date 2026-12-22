/* Nexus: normas vigiadas (Legislação Institucional). Somente leitura da tabela nexus_normas. Sem texto de lei. */
(function(){
'use strict';
var D='Legislação Institucional';
var KEY='nxNormMin';
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e}
function tok(){
 try{
  for(var i=0;i<localStorage.length;i++){
   var k=localStorage.key(i);
   if(/^sb-.*-auth-token$/.test(k)){var v=JSON.parse(localStorage.getItem(k));if(v&&v.access_token)return v.access_token}
  }
 }catch(e){}
 return null;
}
function mount(){
 var cov=document.getElementById('nxCov');
 var host=cov&&cov.parentNode;
 if(!host||!host.parentNode)return null;
 var s=el('section','nx-panel'),h=el('div','nx-head');
 var b=el('div');b.id='nxNorm';
 var btn=el('button','nx-btn','Minimizar');btn.type='button';
 btn.setAttribute('aria-controls','nxNorm');btn.setAttribute('aria-expanded','true');
 function set(min){
  b.hidden=min;
  btn.textContent=min?'Expandir':'Minimizar';
  btn.setAttribute('aria-expanded',String(!min));
  try{localStorage.setItem(KEY,min?'1':'0')}catch(e){}
 }
 btn.onclick=function(){set(!b.hidden)};
 h.append(el('h2','','Normas vigiadas · '+D),btn);
 s.append(h,b);
 host.parentNode.insertBefore(s,host);
 var saved=false;try{saved=localStorage.getItem(KEY)==='1'}catch(e){}
 if(saved)set(true);
 return b;
}
function row(r,sub){
 var x=el('div','nx-row');
 if(sub)x.style.paddingLeft='18px';
 var ids=(r.assuntos&&r.assuntos.length)?r.assuntos.join(' '):(sub?'Ligada':'Histórica');
 var l;
 if(r.fonte_url&&/^https:\/\//.test(r.fonte_url)){
  l=el('a','nx-chip c2',r.link_pendente?'Fonte provisória':'Fonte oficial');
  l.href=r.fonte_url;l.target='_blank';l.rel='noopener noreferrer';l.style.textDecoration='none';
 }else l=el('span','nx-off','Link pendente');
 x.append(el('span','',r.cod+' · '+r.titulo),el('span','nx-chip c'+(sub?3:1),ids),l);
 return x;
}
function draw(b,rows){
 b.textContent='';
 var pr=rows.filter(function(r){return r.tipo==='principal'});
 var li=rows.filter(function(r){return r.tipo==='ligada'});
 var hi=rows.filter(function(r){return r.tipo==='historica'});
 var base=rows.length&&rows[0].baseline_em?rows[0].baseline_em.split('-').reverse().join('/'):'';
 b.append(el('div','nx-mu',pr.length+' principais · '+li.length+' ligadas · '+hi.length+' histórica'+(base?' · base de comparação em '+base:'')+' · vigilância ainda não ativada'));
 pr.forEach(function(p){
  b.append(row(p,false));
  li.filter(function(l){return (l.ligada_a||[]).indexOf(p.cod)>-1}).forEach(function(l){b.append(row(l,true))});
 });
 hi.forEach(function(h){var r=row(h,true);r.style.opacity='.6';b.append(r)});
}
function load(b){
 var c=window.MO_CONFIG,t=tok();
 if(!c||!t){b.append(el('div','nx-empty','Entre no painel para ver as normas vigiadas.'));return}
 var q='select=cod,titulo,tipo,fonte_url,link_pendente,assuntos,ligada_a,baseline_em&disciplina=eq.'+encodeURIComponent(D)+'&order=cod';
 fetch(c.url+'/rest/v1/nexus_normas?'+q,{headers:{apikey:c.publishableKey,Authorization:'Bearer '+t}})
  .then(function(r){if(!r.ok)throw Error(r.status);return r.json()})
  .then(function(rows){draw(b,rows)})
  .catch(function(){b.textContent='';b.append(el('div','nx-empty','Não foi possível carregar as normas agora.'))});
}
var b=mount();if(b)load(b);
})();
