/* ORO: acao principal e movimento discreto. Nao concede XP nem altera desbloqueios. */
(function(){
'use strict';
var root=document.getElementById('oro'),M=window.ORO_MATRIZ,C=window.ORO_CATALOGO||{};
if(!root||!M)return;
var KEY='oro_v1_retomada',lessons=[];
M.modulos.forEach(function(m){for(var n=1;n<=m.n;n++)lessons.push(m.id+'-A'+String(n).padStart(2,'0'))});
function read(k){try{return JSON.parse(localStorage.getItem(k))||{}}catch(e){return {}}}
function done(p,f,id){return !!(p[f]&&p[f][id])}
function complete(p,f){return lessons.every(function(id){return done(p,f,id)})}
function available(id){return !!(C[id]&&C[id].f)}
function saveResume(f,id){try{localStorage.setItem(KEY,JSON.stringify({fase:f,aula:id}))}catch(e){}}
function candidate(){
 var p=read('oro_v1_progresso'),r=read(KEY),f=1;
 while(f<M.fases.length&&complete(p,f))f++;
 if(complete(p,f))return {finished:true};
 var id=r.fase===f&&lessons.indexOf(r.aula)>=0&&available(r.aula)&&!done(p,f,r.aula)?r.aula:null;
 if(!id)id=lessons.find(function(x){return available(x)&&!done(p,f,x)})||null;
 var started=!!r.aula||M.fases.some(function(F){return lessons.some(function(x){return done(p,F.id,x)})});
 return {fase:f,aula:id,started:started};
}
function launch(target){
 var phases=root.querySelectorAll('.oro-fase'),phase=phases[target.fase-1];
 if(!phase||phase.disabled)return;
 phase.click();
 var rows=root.querySelectorAll('.oro-aula');
 for(var i=0;i<rows.length;i++){
  var label=rows[i].querySelector('.oro-aid');
  if(label&&label.textContent===target.aula){
   var details=rows[i].closest('details'),button=rows[i].querySelector('button');
   if(details)details.open=true;
   if(button){saveResume(target.fase,target.aula);button.click()}
   return;
  }
 }
}
function enhance(){
 if(root.querySelector('.oro-top')){
  var label=root.querySelector('.oro-card .eyebrow');
  if(label){
   var text=label.textContent,id=text.split(' · ')[0];
   var phase=M.fases.find(function(F){return text===id+' · Fase '+F.rom});
   if(phase&&lessons.indexOf(id)>=0&&available(id))saveResume(phase.id,id);
  }
  return;
 }
 var stats=root.querySelector('.oro-stats');
 if(!stats||root.querySelector('.oro-start'))return;
 var card=stats.closest('.oro-card'),target=candidate();
 var button=document.createElement('button');button.type='button';button.className='primary oro-start';
 button.textContent=target.finished?'Curso concluído':!target.aula?'Aulas em produção':target.started?'Continuar leitura':'Iniciar curso';
 button.disabled=!!target.finished||!target.aula;
 button.addEventListener('click',function(){launch(candidate())});
 card.appendChild(button);
 var hint=document.createElement('p');hint.className='oro-note oro-start-note';
 hint.textContent=target.finished?'Todas as fases foram concluídas. Você pode reler pelos módulos.':!target.aula?'A próxima leitura será liberada quando uma aula estiver disponível.':'Fase '+M.fases[target.fase-1].rom+' · '+target.aula+' · '+(C[target.aula].t||'Próxima leitura');
 card.appendChild(hint);
 root.querySelectorAll('.oro-fase').forEach(function(b,i){b.classList.toggle('oro-current-motion',i===target.fase-1&&!target.finished&&b.getAttribute('aria-pressed')==='true')});
}
var style=document.createElement('style');
style.textContent='.oro .oro-start{display:block;width:100%;min-height:48px;margin-top:16px;padding:12px 16px;font-weight:700}.oro .oro-start:disabled{opacity:.65;cursor:not-allowed}.oro .oro-start-note{font-size:12px;line-height:1.45}.oro .oro-card{animation:oro-card-enter .3s ease-out both!important}.oro .oro-mod[open]>.oro-mb{animation:oro-module-enter .2s ease-out both!important}.oro .oro-current-motion .oro-hex{animation:oro-phase-breathe 4s ease-in-out infinite!important}@keyframes oro-card-enter{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}@keyframes oro-module-enter{from{opacity:0;transform:translateY(-3px)}to{opacity:1;transform:none}}@keyframes oro-phase-breathe{0%,100%{opacity:1}50%{opacity:.78}}@media(prefers-reduced-motion:reduce){.oro .oro-card,.oro .oro-mod[open]>.oro-mb,.oro .oro-current-motion .oro-hex{animation:none!important;transform:none!important;opacity:1!important}}';
document.head.appendChild(style);
new MutationObserver(enhance).observe(root,{childList:true,subtree:true});
enhance();
})();
