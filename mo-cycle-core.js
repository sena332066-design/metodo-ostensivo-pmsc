/* MCO: regras puras do ciclo; dependências explícitas, sem DOM, rede ou persistência. */
(function(g){'use strict';
function create(BASE,topic,uid,isLegacy=()=>false){
const MCO_DISC=['Legislação Institucional','Direito Constitucional','Português','Direito Penal','Direito Processual Penal','Direito Penal Militar','Leis Especiais','Legislação de Trânsito','Informática'];
const MCO_LABELS=[['Legislação','Institucional'],['Direito','Constitucional'],['Português'],['Direito','Penal'],['Direito','Processual','Penal'],['Direito Penal','Militar'],['Leis','Especiais'],['Código de','Trânsito'],['Informática']];
const MCO_QUEUES=MCO_DISC.map(d=>BASE.filter(x=>x.disciplina===d));
// The immutable record key also contains the link, so an older client cannot
// silently lose cycle credit by omitting optional JSON fields on correction.
function mcoMarker(x){return /^mco-(0|[1-9]\d*)-(\d{3})-(rev|quiz|void)-[A-Za-z0-9-]+$/.exec(x.key||'');}
function mcoLink(x){const m=mcoMarker(x);return m?Number(m[1]):undefined;}
// A zero-value tombstone retains the assignment when the last activity is deleted.
// It is not a review, question, or completed step.
function mcoState(rs){
 if(!Array.isArray(rs)||rs.length>50000)throw Error('Limite ou formato de registros inválido.');
 const steps=new Map(), assigned=new Map(), totals=new Map(), kinds=new Map(), keys=new Set();
 for(const x of rs){
  if(!x||!topic(x.subject)||typeof x.key!=='string'||!/^[A-Za-z0-9-]{1,100}$/.test(x.key)||keys.has(x.key))throw Error('Registro inválido ou duplicado.');keys.add(x.key);
  const marker=mcoMarker(x), n=marker?Number(marker[1]):undefined;
  if(!['rev','quiz','void'].includes(x.kind)||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||!Number.isFinite(Date.parse(x.date))||new Date(x.date).toISOString().slice(0,10)!==x.date||!Number.isSafeInteger(x.r)||!Number.isSafeInteger(x.a)||!Number.isSafeInteger(x.e)||Math.min(x.r,x.a,x.e)<0||Math.max(x.r,x.a,x.e)>100000|| (x.kind==='void'?(x.r!==0||x.a!==0||x.e!==0||!marker):x.r<1||(x.kind==='rev'?(x.a!==0||x.e!==0):(x.r!==1||x.a+x.e===0))))throw Error('Quantidades ou modalidade inválidas.');
  if(!isLegacy(x))totals.set(x.subject,(totals.get(x.subject)||0)+x.r);
  if(!marker){if(Object.hasOwn(x,'cycleStep')||x.key.startsWith('mco-'))throw Error('Chave do ciclo inválida.');continue;}
  if(marker[2]!==x.subject.slice(1)||marker[3]!==x.kind||(Object.hasOwn(x,'cycleStep')&&x.cycleStep!==n)||!Number.isSafeInteger(n)||n>=50000||topic(x.subject).disciplina!==MCO_DISC[n%9])throw Error('Vínculo do ciclo inválido.');
  if(assigned.has(n)&&assigned.get(n)!==x.subject)throw Error('Etapa vinculada a assuntos diferentes.');
  const ks=kinds.get(n)||new Set();if(ks.has(x.kind)||ks.has('void')||(x.kind==='void'&&ks.size))throw Error('Modalidade duplicada ou etapa reaberta incompatível.');
  ks.add(x.kind);kinds.set(n,ks);assigned.set(n,x.subject);if(x.kind!=='void')steps.set(n,x.subject);
 }
 for(let n=0;n<assigned.size;n++)if(!assigned.has(n))throw Error('Etapa futura sem vínculo histórico.');
 let step=0;while(steps.has(step))step++;
 const groups=new Map();for(const n of steps.keys()){const g=Math.floor(n/9);groups.set(g,(groups.get(g)||0)+1)}
 const cycles=[...groups.values()].filter(n=>n===9).length;
 const queue=MCO_QUEUES[step%9];
 const current=assigned.has(step)?topic(assigned.get(step)):queue.reduce((best,x)=>(totals.get(x.id)||0)<(totals.get(best.id)||0)?x:best,queue[0]);
 return {step,position:step%9,round:Math.floor(step/9),cycles,completed:steps.size,steps,assigned,current,covered:BASE.filter(x=>(totals.get(x.id)||0)>0).length};
}
function mcoTransition(before,after){
 const old=mcoState(before),next=mcoState(after),oldKeys=new Set(before.map(x=>x.key));
 for(const [n,id] of old.assigned)if(next.assigned.get(n)!==id)throw Error('A identidade histórica da etapa deve ser preservada.');
 for(const [n,id] of next.assigned)if(!old.assigned.has(n)&&(n!==old.step||id!==old.current.id||!next.steps.has(n)))throw Error('Nova etapa fora da ordem do ciclo.');
 for(const x of after){const n=mcoLink(x);if(n!==undefined&&!oldKeys.has(x.key)&&x.kind!=='void'&&(n!==old.step||x.subject!==old.current.id))throw Error('Lançamento fora da etapa atual.');}
 return next;
}
function mcoDelete(rs,key,keygen=uid){
 const old=rs.find(x=>x.key===key);if(!old||old.kind==='void')throw Error('Atividade inexistente.');
 const next=rs.filter(x=>x.key!==key),n=mcoLink(old);
 if(n!==undefined&&!next.some(x=>mcoLink(x)===n))next.push({key:`mco-${n}-${old.subject.slice(1)}-void-${keygen()}`,kind:'void',subject:old.subject,date:old.date,r:0,a:0,e:0,cycleStep:n});
 mcoTransition(rs,next);return next;
}
function mcoPlan(rs,expected,mode,theory,a,e,date,keygen=uid){
 const state=mcoState(rs);
 if(!expected||state.step!==expected.step||state.current.id!==expected.subject)throw Error('A etapa mudou. Feche o formulário e confira o ciclo.');
 if(!['t','a','b'].includes(mode))throw Error('Selecione a modalidade.');
 const t=mode!=='a',q=mode!=='t',valid=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000;
 if(t&&(!valid(theory)||theory<1)||q&&(!valid(a)||!valid(e)||a+e<1))throw Error('Informe quantidades inteiras válidas; uma bateria deve ter questões.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Error('Data inválida.');
 const base={subject:state.current.id,date,cycleStep:state.step}, added=[];
 const makeKey=kind=>`mco-${state.step}-${state.current.id.slice(1)}-${kind}-${keygen()}`;
 if(t)added.push({...base,key:makeKey('rev'),kind:'rev',r:theory,a:0,e:0});
 if(q)added.push({...base,key:makeKey('quiz'),kind:'quiz',r:1,a,e});
 const next=[...rs.filter(x=>!(x.kind==='void'&&mcoLink(x)===state.step)),...added];
 if(next.length>50000)throw Error('Limite de registros da versão atual atingido. Não houve lançamento.');
 if(new Set(next.map(x=>x.key)).size!==next.length)throw Error('Identificador duplicado.');
 mcoTransition(rs,next);return {next,added};
}
// Entrada universal: a atividade nova do ID vigente usa o mesmo plano do botão Início.
function mcoEntryPlan(rs,x,old,keygen=uid){
 const before=mcoState(rs);
 if(old){const next=rs.map(y=>y.key===old.key?{...x,key:old.key}:y);mcoTransition(rs,next);return {next,advanced:false}}
 if(!['rev','quiz'].includes(x.kind))throw Error('Modalidade inválida.');
 if(x.subject===before.current.id){
  const p=mcoPlan(rs,{step:before.step,subject:before.current.id},x.kind==='rev'?'t':'a',x.r,x.a,x.e,x.date,keygen);
  return {next:p.next,advanced:true};
 }
 const next=[...rs,{...x,key:keygen()}];mcoTransition(rs,next);return {next,advanced:false};
}
return Object.freeze({MCO_DISC,MCO_LABELS,mcoLink,mcoState,mcoTransition,mcoDelete,mcoPlan,mcoEntryPlan});
}
g.MO_CYCLE=Object.freeze({create});
})(typeof window==='undefined'?globalThis:window);
