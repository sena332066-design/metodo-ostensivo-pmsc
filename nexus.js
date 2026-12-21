/* Policial Nexus, etapa 1: modo demonstração. Não lê nem grava no banco e não varre fontes. */
(function(){
'use strict';
const $=function(id){return document.getElementById(id)};
const LOG=['Nexus online. Modo demonstração.','Varredura real: não ativada. Nenhuma fonte conectada.','Os alertas abaixo são exemplos do que aparecerá quando eu estiver ativo.','Cobertura planejada: 6 de 9 disciplinas automáticas, 1 a confirmar, 2 manuais.'];
const ALERTS=[
{id:1,t:'urg',k:'Urgente',d:'Direito Penal',s:'Planalto',h:'Artigo citado em questão foi alterado por lei nova',p:'Revisar o gabarito das questões ligadas ao artigo antes de continuar estudando o assunto.',x:'Aqui eu mostraria o texto antigo e o novo lado a lado, os IDs dos assuntos afetados e as questões que citam o artigo.'},
{id:2,t:'urg',k:'Urgente',d:'Legislação Institucional',s:'Fonte de SC',h:'Fonte sem resposta há mais de 48 h',p:'Não consegui consultar esta fonte. Esta disciplina está sem cobertura até a fonte voltar.',x:'Aqui eu mostraria a última consulta com sucesso, o motivo da falha e o que fazer.'},
{id:3,t:'pos',k:'Possível atualização',d:'Legislação de Trânsito',s:'Câmara dos Deputados',h:'Projeto de lei sobre o tema avançou',p:'Ainda não é lei. Vale acompanhar antes de mexer no conteúdo.',x:'Aqui eu mostraria o projeto, a nova situação e quais assuntos da base ele pode afetar.'},
{id:4,t:'pos',k:'Possível atualização',d:'Direito Constitucional',s:'Leitura',h:'Material de leitura sem revisão há muito tempo',p:'O material deste assunto não é conferido há mais de 90 dias.',x:'Aqui eu mostraria o material, a data da última conferência e o botão Marcar como conferido.'}
];
const COV=[['Direito Constitucional','Automática (planejada)',1],['Direito Penal','Automática (planejada)',1],['Direito Processual Penal','Automática (planejada)',1],['Direito Penal Militar','Automática (planejada)',1],['Leis Especiais','Automática (planejada)',1],['Legislação de Trânsito','Automática (planejada)',1],['Legislação Institucional','A confirmar',2],['Português','Manual',3],['Informática','Manual',3]];
let state=ALERTS.map(function(a){return {a:a,st:'on'}});
function el(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e}
function type(){
 const box=$('nxLog');if(!box)return;
 let i=0;
 (function next(){
  if(i>=LOG.length){const c=box.querySelector('.cur');if(c)c.classList.remove('cur');return}
  const old=box.querySelector('.cur');if(old)old.classList.remove('cur');
  const row=el('div','cur');box.appendChild(row);
  const s=LOG[i++];let n=0;
  (function tick(){row.textContent=s.slice(0,++n);if(n<s.length)setTimeout(tick,16);else setTimeout(next,260)})();
 })();
}
function stats(){
 const live=state.filter(function(x){return x.st==='on'});
 const u=live.filter(function(x){return x.a.t==='urg'}).length,p=live.filter(function(x){return x.a.t==='pos'}).length;
 const defs=[['Urgentes',u,'u'],['Possíveis',p,'p'],['Fontes ativas','0/9',''],['Última varredura','Nunca','']];
 const box=$('nxStats');box.textContent='';
 defs.forEach(function(d,i){const c=el('div','nx-st '+d[2]);c.style.setProperty('--i',String(i));c.append(el('label','',d[0]),el('strong','',String(d[1])));box.append(c)});
}
function list(){
 const box=$('nxList');box.textContent='';
 const vis=state.filter(function(x){return x.st!=='gone'});
 if(!vis.length){box.append(el('div','nx-empty','Nenhum alerta. Nexus em vigilância.'));return}
 vis.sort(function(a,b){return (a.st==='snz')-(b.st==='snz')});
 vis.forEach(function(x,i){
  const a=x.a,c=el('article','nx-card '+a.t+(x.st==='snz'?' off':''));c.style.setProperty('--i',String(i));
  c.append(el('div','nx-hex',a.t==='urg'?'!':'?'));
  const b=el('div');
  const m=el('div','nx-meta');m.append(el('b','',a.k),el('span','','EXEMPLO'),el('span','',a.d),el('span','',a.s));
  if(x.st==='snz')m.append(el('span','','Adiado'));
  b.append(m,el('h3','',a.h),el('p','',a.p),el('div','nx-det',a.x));
  const act=el('div','nx-act');
  const r=el('button','nx-btn','Revisar');r.type='button';r.onclick=function(){c.classList.toggle('open')};
  const s=el('button','nx-btn','Adiar');s.type='button';s.onclick=function(){x.st='snz';render()};
  const d=el('button','nx-btn','Dispensar');d.type='button';d.onclick=function(){x.st='gone';render()};
  act.append(r,s,d);b.append(act);c.append(b);box.append(c);
 });
}
function cov(){
 const box=$('nxCov');box.textContent='';
 COV.forEach(function(r){
  const row=el('div','nx-row');
  row.append(el('span','',r[0]),el('span','nx-chip c'+r[2],r[1]),el('span','nx-off','Não ativada'));
  box.append(row);
 });
}
function render(){stats();list()}
$('nxReset').onclick=function(){state=ALERTS.map(function(a){return {a:a,st:'on'}});render()};
render();cov();type();
})();
