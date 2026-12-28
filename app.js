
'use strict';
const BASE=window.MO_BASE;
const DISC=[...new Set(BASE.map(x=>x.disciplina))];
const TOPIC_BY_ID=new Map(BASE.map(x=>[x.id,x]));
let HIST=null;
const HISTORY_PAGE_SIZE=100;const historyPages={rev:0,quiz:0};
const VIEWS=[['home','<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>','Painel Geral',''],['base','<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 3v18M8 9h13M8 15h13"/></svg>','Assuntos 179','179 assuntos · 9 disciplinas · ordem oficial.'],['rev','<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 7v5h-5M20 12a8 8 0 1 0-2 6"/></svg>','Revisões','Registre revisões concluídas por assunto.'],['quiz','<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="m8 8 1 1 2-2M13 8h3m-8 6 1 1 2-2m2 1h3"/></svg>','Questões','Lance acertos e erros; cada bateria soma uma revisão.'],['perf','<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 3v17h17M8 16v-4m5 4V8m5 8V5"/></svg>','Desempenho','Resultados gerais, por disciplina e por assunto.'],['study','<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 5h7l2 2h9v13H3zM12 10v7m-3-4h6"/></svg>','Núcleo de Estudo','Aulas nativas por ID oficial.']];
let records=[],materials=[],nativeLessons=new Map(),nativeReady=false,view='home',chosen=BASE[0].id,edit=null,db=null,studySeq=0,storageOk=true;
const $=s=>document.querySelector(s);const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const fmt=n=>Number(n).toLocaleString('pt-BR');const pct=n=>n===null?'Não aferido':n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+'%';const empty=()=>({r:0,a:0,e:0});const today=()=>new Date().toLocaleDateString('sv-SE');const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
function notify(msg){$('#notice').textContent=msg||''}function topic(id){return TOPIC_BY_ID.get(id)}function add(s,x){s.r+=x.r||0;s.a+=x.a||0;s.e+=x.e||0;return s}function stats(rs){const s=rs.reduce(add,empty());s.q=s.a+s.e;s.p=s.q?100*s.a/s.q:null;return s}function stat(id){return stats(records.filter(r=>r.subject===id))}function color(p){return p===null?'muted':p===100?'green':p>=95?'yellow':'red'}function status(p){return p===null?'Não aferido':p===100?'Gabaritado':p>=95?'Meta atingida':'Abaixo da meta'}let version=0,busy=false;
let client, user;
function requireOK(result){if(result.error)throw Error(result.error.message);return result.data;}
async function read(){try{
 const state= requireOK(await client.from('mo_state').select('records,version').eq('user_id',user.id).single());
 const cycle=mcoState(state.records);window.MO_NEURAL?.seed(user.id,cycle,state.version);records=state.records;version=state.version;
 HIST=requireOK(await client.from('mo_history').select('r,a,e').eq('user_id',user.id).maybeSingle());storageOk=true;return true;
}catch(e){storageOk=false;notify(e.message);return false}}
async function commit(next){if(!storageOk||busy){notify('Aguarde ou recarregue a página.');return false}busy=true;try{
 const before=mcoState(records);mcoTransition(records,next);
 window.MO_NEURAL?.seed(user.id,before,version);
 const row=requireOK(await client.from('mo_state').update({version:version+1,records:next}).eq('user_id',user.id).eq('version',version).select('version').maybeSingle());
 if(!row){storageOk=false;throw Error('Conflito de sincronização. Recarregue a página antes de registrar novamente.');}
 version=row.version;records=next;return true;
}catch(e){storageOk=false;notify(e.message);return false}finally{busy=false}}
async function reloadLessons(){let list=[],from=0;for(;;){const page=requireOK(await client.from('mo_lessons').select('key,subject,title,name,size,date,path,sha256').eq('user_id',user.id).order('date',{ascending:false}).order('key').range(from,from+499));list.push(...page);if(page.length<500)break;from+=500;}materials=list;db=true;}
async function api(path,options={}){if(path==='/api/logout'){requireOK(await client.auth.signOut());return;}throw Error('Operação desconhecida.');}
async function reloadNative(){nativeReady=false;try{const rows=requireOK(await client.from('mo_aulas_nativas').select('subject,version,title').eq('published',true).order('subject'));if(!Array.isArray(rows)||rows.some(x=>!topic(x.subject)||!Number.isInteger(x.version)))throw Error('Catálogo inválido');nativeLessons=new Map(rows.map(x=>[x.subject,x]));nativeReady=true;}catch(e){nativeLessons=new Map();notify('Catálogo de aulas indisponível. Materiais de origem preservados.');}}
async function fetchNative(meta){const row=requireOK(await client.from('mo_aulas_nativas').select('subject,version,body_html').eq('subject',meta.subject).eq('version',meta.version).eq('published',true).single());if(row.subject!==meta.subject||row.version!==meta.version||!row.body_html)throw Error('Aula divergente');return row.body_html;}
async function fetchLessonBlob(f){const blob=requireOK(await client.storage.from('mo-aulas').download(f.path));if(!f.sha256||blob.size!==f.size)throw Error('Material de origem divergente');const bytes=await blob.arrayBuffer(),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');if(hash!==f.sha256)throw Error('Integridade do PDF não confirmada');return blob;}
function legacyFor(id){return materials.filter(f=>f.subject===id&&window.MO_PDF?.isPDF(f))}
function lessonSlot(id){const n=nativeLessons.get(id),old=legacyFor(id);if(n)return `<div class="mo-aula-slot"><button type="button" class="primary" data-theory="${esc(id)}">Ler aula</button><span class="tag">Aula nativa · V${n.version}</span></div>`;if(old.length)return `<div class="mo-aula-slot"><span class="tag">Aula nativa em produção · leitura transitória da fonte original</span>${old.map(f=>`<button type="button" class="button" data-read-file="${esc(f.key)}">Ler ${esc(f.title||'material original')}</button>`).join('')}</div>`;return `<div class="mo-aula-slot"><strong>${nativeReady?'Aula em produção':'Catálogo não confirmado'}</strong><span class="tag">${nativeReady?'Nenhuma aula publicada para este ID.':'Recarregue para conferir a disponibilidade.'}</span></div>`;}
function metrics(s){return `<div class="grid four">${[['Revisões',s.r,''],['Questões',s.q,''],['Acertos',s.a,'green'],['Erros',s.e,'red']].map(([l,v,c])=>`<div class="card metric"><label>${l}</label><strong class="${c}">${fmt(v)}</strong></div>`).join('')}</div>`}function progress(s){return `<section class="card section"><div class="row"><h2>Desempenho geral</h2><span class="${color(s.p)} compact">${status(s.p)}</span></div><div class="metric"><strong class="${color(s.p)}">${pct(s.p)}</strong></div><div class="bar"><div class="fill" style="width:${s.p||0}%;background:var(--${s.p===null?'yellow':color(s.p)})"></div><div class="marker"></div></div><div class="row compact muted"><span>${fmt(s.a)} de ${fmt(s.q)} questões</span><span>Meta 95%</span></div></section>`}function quick(label,v,cls='button'){return `<button type="button" class="${cls}" data-go="${v}">${label}</button>`}function moCoverage(items,totalRevisions){
  const n=items.length;
  const covered=items.filter(x=>x.s.r>0).length;
  return {n,covered,coverage:n?100*covered/n:0,average:n?totalRevisions/n:0,goal:n*5,progress:n?Math.min(100,100*totalRevisions/(n*5)):0};
}
function moAlerts(items){
  return items.filter(x=>x.s.q>=50 && 5*x.s.a<4*x.s.q)
    .sort((a,b)=>a.s.p-b.s.p||a.id.localeCompare(b.id));
}
function moCoverageCard(c,s){return `<section class="card" data-mo-fold="home-coverage"><h2>Seu estudo atual</h2><div class="section row"><span>Assuntos revisados</span><strong class="num">${fmt(c.covered)}/${fmt(c.n)}</strong></div><div class="bar" role="progressbar" aria-label="Cobertura de assuntos" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${c.coverage}"><div class="fill" style="width:${c.coverage}%;background:var(--yellow)"></div></div><div class="row compact muted"><span>Cobertura: ${pct(c.coverage)}</span><span>Meta 100%</span></div><div class="section row"><span>Média de revisões por assunto</span><strong class="num yellow">${c.average.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})}</strong></div><div class="bar" role="progressbar" aria-label="Progresso da meta de revisões" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${c.progress}"><div class="fill" style="width:${c.progress}%;background:var(--yellow)"></div></div><div class="row compact muted"><span>${fmt(s.r)} de ${fmt(c.goal)} revisões</span><span>Meta 5,00</span></div><div class="file-actions section">${quick('Registrar revisão','rev','primary')}${quick('Lançar questões','quiz')}</div></section>`}
function moErrorCard(items){const alerts=moAlerts(items),eligible=items.filter(x=>x.s.q>=50).length;const row=x=>`<div class="discipline"><div class="row"><span class="id">${esc(x.id)}</span><strong class="red num">${x.s.p>=79.995?'&lt; 80%':pct(x.s.p)}</strong></div><div class="strong">${esc(x.assunto)}</div><div class="compact muted">${esc(x.disciplina)} · ${fmt(x.s.q)} questões · ${fmt(x.s.a)} acertos · ${fmt(x.s.e)} erros</div><div class="file-actions"><button type="button" class="primary" data-open="${esc(x.id)}">Revisar assunto</button></div></div>`;return `<section class="card section" data-mo-fold="home-error-intelligence"><div class="row"><h2>Inteligência de Erros</h2><span class="${alerts.length?'red':'muted'} compact">${alerts.length?fmt(alerts.length)+' alerta(s)':'Sem alertas ativos'}</span></div><p class="compact muted">Revisão prioritária: abaixo de 80% com pelo menos 50 questões acumuladas por ID.</p><div class="compact muted">${fmt(eligible)} de ${fmt(items.length)} assuntos com amostra suficiente.</div>${alerts.length?alerts.slice(0,3).map(row).join('')+(alerts.length>3?`<details class="section"><summary>Ver mais ${fmt(alerts.length-3)} alerta(s)</summary>${alerts.slice(3).map(row).join('')}</details>`:''):`<p class="section muted">${eligible?'Nenhum assunto elegível abaixo do limite.':'Aguardando amostra mínima para análise.'}</p>`}</section>`}
// MCO 1.0 — cycle credits live in the same canonical records as reviews/questions.
const MCO_DISC=['Legislação Institucional','Direito Constitucional','Português','Direito Penal','Direito Processual Penal','Direito Penal Militar','Leis Especiais','Legislação de Trânsito','Informática'];
const MCO_LABELS=[['Legislação','Institucional'],['Direito','Constitucional'],['Português'],['Direito','Penal'],['Direito','Processual','Penal'],['Direito Penal','Militar'],['Leis','Especiais'],['Código de','Trânsito'],['Informática']];
const MCO_QUEUES=MCO_DISC.map(d=>BASE.filter(x=>x.disciplina===d));
let mcoDraft=null;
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
  totals.set(x.subject,(totals.get(x.subject)||0)+x.r);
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
/* MCO R4: projeção ortográfica de nove círculos em planos 3D, com fase visual protegida. */
const MCO_SOL_ORBITS=[[171,98,-76],[179,118,-56],[189,91,-35],[175,132,-15],[184,83,8],[192,120,29],[177,94,49],[186,138,68],[195,105,87]];
const MCO_SOL_LABELS=MCO_LABELS.map((lines,i)=>i===7?['Legislação','de Trânsito']:lines);
function mcoSolarPosition(i,t){
 const [rx,ry,tilt]=MCO_SOL_ORBITS[i],f=.06+i*.009,a=tilt*Math.PI/180;
 const theta=(i*40-90)*Math.PI/180+t*2*Math.PI/100+.035*(Math.sin(t*f+i*1.7)-Math.sin(i*1.7)),local=theta-a,u=Math.atan2(rx*Math.sin(local),ry*Math.cos(local));
 const x=rx*Math.cos(u),y=ry*Math.sin(u),z=Math.sqrt(rx*rx-ry*ry)*Math.sin(u);
 return {x:x*Math.cos(a)-y*Math.sin(a),y:x*Math.sin(a)+y*Math.cos(a),z,u,scale:1+z/1100};
}
function mcoSolarTrail(i,u){
 const [rx,ry]=MCO_SOL_ORBITS[i],paths=['',''],start=u-.49,end=u,cut=Math.floor(end/Math.PI)*Math.PI;
 const xy=a=>(rx*Math.cos(a)).toFixed(2)+' '+(ry*Math.sin(a)).toFixed(2);
 const arc=(a,b)=>'M '+xy(a)+' A '+rx+' '+ry+' 0 0 1 '+xy(b);
 const side=a=>Math.sin(a)>=0?1:0;
 if(cut>start&&cut<end){paths[side((start+cut)/2)]=arc(start,cut);paths[side((cut+end)/2)]=arc(cut,end)}else paths[side((start+end)/2)]=arc(start,end);
 return paths;
}
/* R5: rótulo ancorado no plasma, com alternativas locais e sem linhas de ligação. */
function mcoSolarLayout(t,current,metrics,previous){
 const pts=MCO_SOL_LABELS.map((_,i)=>mcoSolarPosition(i,t)),out=[];
 const overlap=(a,b,p)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+p&&Math.abs(a.y-b.y)<(a.h+b.h)/2+p;
 const obs=pts.map((p,i)=>({...p,w:(i===current?36:30)*p.scale,h:(i===current?36:30)*p.scale}));obs.push({x:0,y:0,w:160,h:148});
 const angles=[90,270,0,180,45,135,225,315,67.5,112.5,247.5,292.5,22.5,157.5,202.5,337.5];
 const candidates=pts.map((p,i)=>{
  const ls=MCO_SOL_LABELS[i],w=metrics?.[i]?.w||Math.max(...ls.map(l=>l.length))*7.3+6,h=metrics?.[i]?.h||ls.length*14.5+4,r=(i===current?18:15)*p.scale,cs=[];
  for(const angle of angles){const a=angle*Math.PI/180,ux=Math.cos(a),uy=Math.sin(a),ex=Math.min(w/2/Math.max(.001,Math.abs(ux)),h/2/Math.max(.001,Math.abs(uy)));
   for(const gap of [3,7,11,15]){const d=r+ex+gap,q={x:p.x+ux*d,y:p.y+uy*d,w,h,gap,angle};
    if(Math.abs(q.x)+w/2>249||Math.abs(q.y)+h/2>249||obs.some((o,j)=>j!==i&&overlap(q,o,3)))continue;
    const change=previous?.[i]!=null&&previous[i]!==angle?7:0;
    cs.push({...q,cost:gap*4+(angle===90?0:angle===270?5:angle===0||angle===180?9:12)+d*.1+change});
   }
  }return cs.sort((a,b)=>a.cost-b.cost)
 });
 let tries=0;
 function solve(todo,placed){
  if(!todo.length)return true;if(++tries>500)return false;let best=-1,avail;
  for(const i of todo){const a=candidates[i].filter(q=>!placed.some(o=>overlap(q,o,3)));if(!a.length)return false;if(!avail||a.length<avail.length||(a.length===avail.length&&i===current)){best=i;avail=a}}
  for(const q of avail){out[best]=q;if(solve(todo.filter(i=>i!==best),[...placed,q]))return true}return false;
 }
 const ok=solve(MCO_SOL_LABELS.map((_,i)=>i),[]);
 if(!ok){ // degradação limitada: manter cada rótulo no SVG e próximo do próprio plasma.
  const placed=[],order=[current,...pts.map((_,i)=>i).filter(i=>i!==current)];
  const clamp=(v,lim)=>Math.max(-lim,Math.min(lim,v));
  const area=(a,b)=>Math.max(0,(a.w+b.w)/2+3-Math.abs(a.x-b.x))*Math.max(0,(a.h+b.h)/2+3-Math.abs(a.y-b.y));
  for(const i of order){const p=pts[i],ls=MCO_SOL_LABELS[i],w=metrics?.[i]?.w||Math.max(...ls.map(l=>l.length))*7.3+6,h=metrics?.[i]?.h||ls.length*14.5+4,r=(i===current?18:15)*p.scale;
   const options=candidates[i].length?candidates[i]:angles.map(angle=>{const a=angle*Math.PI/180,dx=Math.cos(a),dy=Math.sin(a),d=r+Math.min(w/2/Math.max(.001,Math.abs(dx)),h/2/Math.max(.001,Math.abs(dy)))+7;return {x:clamp(p.x+dx*d,249-w/2),y:clamp(p.y+dy*d,249-h/2),w,h,gap:7,angle,cost:d}});
   const score=q=>q.cost+placed.reduce((n,a)=>n+area(q,a)*8,0)+obs.reduce((n,a,j)=>n+(j===i?0:area(q,a)*4),0);
   out[i]=options.reduce((best,q)=>score(q)<score(best)?q:best,options[0]);placed.push(out[i]);
  }
 }
 return {pts,labels:out,ok};
}
var mcoSolarObserver=null,mcoSolarNode=null,mcoSolarVisible=true,mcoSolarFrame=0,mcoSolarElapsed=0,mcoSolarLast=0,mcoSolarPaint=0,mcoSolarCache=null;
const mcoSolarPreference=window.matchMedia('(prefers-reduced-motion: reduce)');
let mcoSolarManualPaused=false;try{mcoSolarManualPaused=localStorage.getItem('mo_orbita_pausada')==='1'}catch{}
/* Reuse local label anchors only while all collision checks remain valid. */
function mcoSolarFastLayout(t,current,c){
 const pts=MCO_SOL_LABELS.map((_,i)=>mcoSolarPosition(i,t));
 if(c.local&&c.localCurrent===current){
  const labels=pts.map((p,i)=>({...c.local[i],x:p.x+c.local[i].dx,y:p.y+c.local[i].dy}));
  const obs=pts.map((p,i)=>({...p,w:(i===current?36:30)*p.scale,h:(i===current?36:30)*p.scale}));obs.push({x:0,y:0,w:160,h:148});
  const overlap=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+3&&Math.abs(a.y-b.y)<(a.h+b.h)/2+3;
  if(labels.every((q,i)=>Math.abs(q.x)+q.w/2<=249&&Math.abs(q.y)+q.h/2<=249&&!obs.some((o,j)=>j!==i&&overlap(q,o))&&!labels.slice(0,i).some(o=>overlap(q,o))))return {pts,labels,ok:true};
 }
 const l=mcoSolarLayout(t,current,c.metrics,c.previous);c.localCurrent=current;c.local=l.ok?l.labels.map((q,i)=>({...q,dx:q.x-l.pts[i].x,dy:q.y-l.pts[i].y})):null;return l;
}
function mcoSolarDraw(t){
 const el=mcoSolarNode,c=mcoSolarCache;if(!el||!c)return;
 const l=mcoSolarFastLayout(t,Number(el.dataset.visualStep??c.current)%9,c);c.previous=l.labels.map(q=>q.angle);
 l.pts.forEach((p,i)=>{
  const q=l.labels[i],n=c.nodes[i],label=c.labels[i],anchor=c.anchors[i],rear=p.z<0,layer=rear?c.back:c.front;
  if(n.parentNode!==layer)layer.appendChild(n);
  n.setAttribute('transform','translate('+p.x.toFixed(2)+' '+p.y.toFixed(2)+') scale('+p.scale.toFixed(3)+')');
  if(n.classList.contains('sol-rear-node')!==rear)n.classList.toggle('sol-rear-node',rear);
  const [backTrail,frontTrail]=mcoSolarTrail(i,p.u);c.rearTrails[i].setAttribute('d',backTrail);c.frontTrails[i].setAttribute('d',frontTrail);
  anchor.setAttribute('transform','translate('+p.x.toFixed(2)+' '+p.y.toFixed(2)+')');
  label.setAttribute('transform','translate('+(q.x-p.x).toFixed(2)+' '+(q.y-p.y).toFixed(2)+')');
 });
 window.MO_NEURAL?.frame(el,t,l.pts);
}
function mcoSolarTick(now){
 mcoSolarFrame=0;if(!mcoSolarNode?.isConnected||mcoSolarNode.hasAttribute('data-motion-paused'))return;
 if(mcoSolarLast)mcoSolarElapsed+=Math.min(100,now-mcoSolarLast)/1000;mcoSolarLast=now;
 if(now-mcoSolarPaint>=15){mcoSolarDraw(mcoSolarElapsed);mcoSolarPaint=now}
 mcoSolarFrame=requestAnimationFrame(mcoSolarTick);
}
function mcoSolarSync(){
 syncSettingsMotion();
 const el=mcoSolarNode;if(!el||!el.isConnected){if(mcoSolarFrame)cancelAnimationFrame(mcoSolarFrame);mcoSolarFrame=0;if(mcoSolarObserver)mcoSolarObserver.disconnect();mcoSolarNode=null;mcoSolarCache=null;window.MO_NEURAL?.detach();return;}
 const reduced=mcoSolarPreference.matches||document.body.classList.contains('holo-still'),stop=document.hidden||reduced||mcoSolarManualPaused||!mcoSolarVisible;
 el.toggleAttribute('data-motion-paused',stop);
 window.MO_NEURAL?.motion(el,reduced||mcoSolarManualPaused);
 if(typeof el.pauseAnimations==='function'){if(stop)el.pauseAnimations();else el.unpauseAnimations()}
 if(stop){if(mcoSolarFrame)cancelAnimationFrame(mcoSolarFrame);mcoSolarFrame=0;mcoSolarLast=0}
 else if(!mcoSolarFrame){mcoSolarLast=0;mcoSolarFrame=requestAnimationFrame(mcoSolarTick)}
}
function mcoSolarAttach(){
 const el=document.querySelector('#screen .mco-solar');if(!el||el===mcoSolarNode)return;
 if(mcoSolarObserver)mcoSolarObserver.disconnect();if(mcoSolarFrame)cancelAnimationFrame(mcoSolarFrame);
 mcoSolarNode=el;mcoSolarFrame=0;mcoSolarLast=0;mcoSolarPaint=0;mcoSolarVisible=!('IntersectionObserver' in window);
 const sorted=sel=>[...el.querySelectorAll(sel)].sort((a,b)=>Number(a.dataset.orbit)-Number(b.dataset.orbit));
 const nodes=sorted('.sol-node'),labels=sorted('.sol-label'),anchors=sorted('.sol-label-anchor'),rearTrails=sorted('.sol-trail-rear'),frontTrails=sorted('.sol-trail-front'),back=el.querySelector('.sol-back-nodes'),front=el.querySelector('.sol-front-nodes');
 if([nodes,labels,anchors,rearTrails,frontTrails].some(x=>x.length!==9)||!back||!front)return;
 const metrics=labels.map((e,i)=>{try{const b=e.getBBox();return {w:Math.max(b.width+6,Math.max(...MCO_SOL_LABELS[i].map(l=>l.length))*7.3+6),h:Math.max(b.height+4,MCO_SOL_LABELS[i].length*14.5+4)}}catch(_){return null}});
 mcoSolarCache={current:Number(el.dataset.current),nodes,labels,anchors,rearTrails,frontTrails,back,front,metrics,previous:null};if(user&&storageOk)window.MO_NEURAL?.attach(el,user.id,mcoState(records),version);mcoSolarDraw(mcoSolarElapsed);mcoSolarSync();
 if('IntersectionObserver' in window){mcoSolarObserver=new IntersectionObserver(entries=>{mcoSolarVisible=entries[0].intersectionRatio>=.35;mcoSolarSync()},{threshold:[0,.35]});mcoSolarObserver.observe(el)}
}
document.addEventListener('visibilitychange',mcoSolarSync);
if(mcoSolarPreference.addEventListener)mcoSolarPreference.addEventListener('change',mcoSolarSync);else if(mcoSolarPreference.addListener)mcoSolarPreference.addListener(mcoSolarSync);
new MutationObserver(mcoSolarSync).observe(document.body,{attributes:true,attributeFilter:['class']});
new MutationObserver(()=>{if(mcoSolarNode&&!mcoSolarNode.isConnected)mcoSolarSync()}).observe(document.getElementById('screen'),{childList:true});
function mcoGraphic(s){
 const labels=MCO_SOL_LABELS;
 const palette={current:['#F57C00','#FFB74D','#FFF1D5'],done:['#0F8B8D','#6CB9B9','#E0F8F7'],pending:['#0B3C49','#43818B','#BED0D5']};
 const stateAt=i=>i===s.position?'current':s.steps.has(s.round*9+i)?'done':'pending';
 const colors=Object.entries(palette).map(([key,c])=>`<radialGradient id="sol-${key}" cx="35%" cy="30%" r="75%"><stop stop-color="${c[2]}"/><stop offset=".20" stop-color="${c[1]}"/><stop offset=".62" stop-color="${c[0]}"/><stop offset="1" stop-color="#072B35"/></radialGradient>`).join('');
 const initial=mcoSolarLayout(mcoSolarElapsed,s.position);
 const orbits=front=>MCO_SOL_ORBITS.map(([rx,ry,tilt],i)=>{const state=stateAt(i),c=palette[state],side=front?'front':'rear',arc=front?1:0;
  const d='M '+rx+' 0 A '+rx+' '+ry+' 0 0 '+arc+' '+(-rx)+' 0',trail=mcoSolarTrail(i,initial.pts[i].u)[front?1:0];
  return `<g transform="rotate(${tilt})"><path class="sol-orbit sol-orbit-${state} sol-plane-${side}" d="${d}" fill="none" stroke="${c[1]}"/><path class="sol-orbit-dashes sol-plane-${side}" d="${d}" fill="none" stroke="${c[1]}" pathLength="100" stroke-dasharray=".18 4.82"/><path class="sol-trail sol-trail-${state} sol-trail-${side}" data-orbit="${i}" d="${trail}" fill="none" stroke="${c[1]}"/></g>`
 }).join('');
 const labelMarkup=labels.map((lines,i)=>{const q=initial.labels[i],p=initial.pts[i],state=stateAt(i);return `<g class="sol-label-anchor" data-orbit="${i}" transform="translate(${p.x} ${p.y})"><g class="sol-label sol-label-${state}" data-orbit="${i}" transform="translate(${q.x-p.x} ${q.y-p.y})" fill="${state==='current'?'#FFB74D':'#F3F5F7'}" font-size="14.5" font-weight="${state==='current'?750:600}" stroke="#072B35" stroke-width="2.4" paint-order="stroke fill" stroke-linejoin="round">${lines.map((line,j)=>`<text x="0" y="${(j-(lines.length-1)/2)*14.5+4.5}">${esc(line)}</text>`).join('')}</g></g>`}).join('');
 const planets=labels.map((lines,i)=>{const {x,y,z,scale}=initial.pts[i],state=stateAt(i),c=palette[state],r=state==='current'?15:state==='done'?13:11;
 return `<g transform="translate(${x} ${y}) scale(${scale})" class="sol-node sol-${state}${z<0?' sol-rear-node':''}" data-orbit="${i}"><g><circle class="sol-atmosphere" r="${r+10}" fill="${c[0]}"/><circle class="sol-aura" r="${r+6}" fill="none" stroke="${c[1]}" stroke-width=".75"/><circle class="sol-corona" r="${r+9}" fill="none" stroke="${c[1]}" stroke-width=".85" stroke-dasharray="1 4 6 8"><animateTransform attributeName="transform" type="rotate" from="360" to="0" dur="${10+i%4*2}s" repeatCount="indefinite"/></circle><circle class="sol-shell" r="${r+3}" fill="none" stroke="${c[1]}" stroke-width=".7" opacity=".65" stroke-dasharray="18 7 4 7"><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="${12+i%3*3}s" repeatCount="indefinite"/></circle><circle class="sol-sphere" r="${r}" fill="url(#sol-${state})" stroke="${c[1]}" stroke-width="1.1"/><circle class="sol-sphere-shade" r="${r-.5}" fill="url(#sol-sphere-shade)"/><ellipse class="sol-specular" cx="${-r*.25}" cy="${-r*.34}" rx="${r*.38}" ry="${r*.21}" transform="rotate(-25)" fill="${c[2]}" opacity=".26"/><circle class="sol-rim" r="${r-1.3}" fill="none" stroke="${c[2]}" stroke-width=".6" stroke-dasharray="${r*.85} ${r*5.4}" transform="rotate(-145)"/><g class="sol-plasma"><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="${19+i%3*4}s" repeatCount="indefinite"/><path d="M ${-r*.83} 0 Q ${-r*.55} ${-r*.66} 0 ${-r*.15} T ${r*.83} 0 M ${-r*.55} ${-r*.56} Q ${r*.1} ${r*.1} ${r*.45} ${r*.58}" fill="none" stroke="${c[2]}" stroke-width=".65"/><path d="M ${-r*.78} ${-r*.24} Q ${-r*.22} ${r*.67} ${r*.29} ${r*.13} T ${r*.82} ${r*.12} M ${-r*.2} ${-r*.88} Q ${r*.6} ${-r*.32} ${r*.13} ${r*.76}" fill="none" stroke="${c[2]}" stroke-width=".75" opacity=".72"/><circle cx="${r*.75}" cy="0" r=".85" fill="${c[2]}"/><circle cx="${-r*.5}" cy="${r*.46}" r=".8" fill="${c[2]}"/></g><path class="sol-filament" d="M ${-r*.72} 2 Q ${-r*.2} ${-r*.8} 0 0 T ${r*.72} -2 M ${-r*.65} ${r*.45} Q 0 ${-r*.45} ${r*.55} ${r*.36}" fill="none" stroke="${c[2]}" stroke-width=".8" opacity=".63"/><circle cx="${-r*.28}" cy="${-r*.35}" r="1.1" fill="${c[2]}"/><g class="sol-electrons"><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="${5+i%4*1.2}s" repeatCount="indefinite"/><ellipse rx="${r+5}" ry="${r*.62}" fill="none" stroke="${c[1]}" stroke-width=".6" opacity=".55"/><circle cx="${r+5}" cy="0" r="1.45" fill="${c[2]}"/><circle cx="${-r-5}" cy="0" r=".9" fill="${c[1]}"/></g></g></g>`});
 const outline='M -5 -72 C -12 -91 -37 -90 -46 -72 C -63 -75 -76 -60 -74 -46 C -89 -36 -89 -15 -80 -4 C -91 13 -80 31 -70 37 C -72 56 -56 68 -43 65 C -36 81 -16 83 -6 66 C 0 54 -3 33 -3 20 L -3 -52 Q -3 -66 -5 -72 Z';
 const paths=['M -7 -63 Q -22 -78 -37 -65 T -55 -45 Q -66 -42 -66 -29','M -12 -49 Q -30 -60 -42 -45 T -69 -23 Q -83 -7 -70 8','M -7 -34 Q -22 -42 -34 -28 T -58 -20 Q -68 -10 -58 6','M -10 -15 Q -28 -29 -43 -12 T -67 12 Q -78 26 -62 35','M -7 4 Q -25 -6 -37 9 T -57 29 Q -70 42 -51 53','M -8 23 Q -22 15 -32 29 T -45 52 Q -40 65 -27 65','M -8 43 Q -21 33 -22 49 T -16 66','M -48 -66 Q -47 -51 -58 -48 M -72 -36 Q -58 -34 -50 -24','M -79 14 Q -63 17 -60 28 M -63 42 Q -46 37 -44 24','M -37 -59 Q -29 -42 -18 -39 M -40 48 Q -29 46 -24 58','M -43 -72 Q -33 -55 -51 -52 T -61 -38','M -73 -39 Q -58 -44 -45 -35 T -24 -20','M -77 -7 Q -62 -4 -48 7 T -23 3','M -72 29 Q -55 21 -46 36 T -30 52','M -54 57 Q -46 47 -36 43 T -15 38','M -21 -73 Q -32 -64 -21 -55 T -8 -46','M -20 -33 Q -38 -20 -25 -10 T -9 8','M -57 -18 Q -44 -7 -49 11 T -38 25'];
 const mesh=[[-12,-64],[-24,-72],[-38,-66],[-50,-56],[-62,-49],[-72,-32],[-78,-13],[-74,8],[-68,23],[-61,39],[-50,55],[-38,63],[-25,69],[-13,58],[-18,-48],[-32,-51],[-45,-40],[-57,-28],[-65,-14],[-53,-6],[-38,-20],[-21,-27],[-10,-14],[-20,1],[-35,9],[-48,18],[-59,28],[-48,39],[-34,31],[-21,22],[-9,35],[-28,49],[-18,48],[-41,50],[-57,12],[-36,-35],[-24,-8],[-12,17]];
 const micro=Array.from({length:50},(_,j)=>{const y=-67+(j*37%134),width=Math.sqrt(Math.max(0,1-(y/80)**2))*64;return [-7-(j*29%Math.max(1,Math.floor(width))),y]});
 const hemisphere=(mirror,color,light)=>`<g class="sol-hemisphere" transform="scale(${mirror*.94} .94)"><path class="sol-brain-shell" d="${outline}" fill="url(#sol-brain)" stroke="${color}" stroke-width="1.4"/><path class="sol-brain-depth" d="${outline}" transform="translate(-3 4) scale(.94)" fill="none" stroke="${color}" stroke-width="3" opacity=".2"/><path class="sol-brain-contour" d="${outline}" fill="none" stroke="${light}" stroke-width="1.1" pathLength="100" stroke-dasharray="9 91"><animate attributeName="stroke-dashoffset" from="0" to="-100" dur="${mirror===1?13:16}s" repeatCount="indefinite"/></path><path class="sol-brain-rim" d="${outline}" fill="none" stroke="${light}" stroke-width=".6" opacity=".5" transform="scale(.95)"/>${paths.map((d,j)=>`<path class="sol-neural-track" d="${d}" fill="none" stroke="${color}" stroke-width="${j%3===0?1.45:.85}" opacity="${j%3===0?.8:.53}" stroke-linecap="round"/>${j<18?`<path class="sol-neural-spark" d="${d}" fill="none" stroke="${light}" stroke-width="1.6" pathLength="100" style="--spark-delay:-${(j*.41).toFixed(2)}s;--spark-duration:${(1.25+j%5*.27).toFixed(2)}s"/>`:``}${j<18?`<circle class="sol-impulse" r="1.25" fill="${light}" opacity=".75"><animateMotion path="${d}" dur="${1.05+j%5*.25}s" begin="-${(j*.37).toFixed(2)}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".18;.85;.55;.18" dur="${2.6+j%3*.4}s" repeatCount="indefinite"/></circle>`:''}`).join('')}${[[-37,-65],[-42,-45],[-66,-29],[-70,8],[-62,35],[-51,53],[-27,65],[-16,66],[-34,-28],[-37,9],[-32,29]].map(([x,y],j)=>`<circle class="sol-synapse" cx="${x}" cy="${y}" r="${j%3===0?2:1.2}" fill="${light}" opacity=".62" style="--spark-delay:-${(j*.31).toFixed(2)}s"/>`).join('')}${mesh.map(([x,y],j)=>{const next=mesh.filter(([a,b],k)=>k>j&&Math.hypot(a-x,b-y)<24).slice(0,2);return `${next.map(([a,b])=>`<path class="sol-mesh-link" d="M ${x} ${y} L ${a} ${b}" stroke="${color}" fill="none"/>`).join('')}<circle class="sol-mesh-node${j%3===0?' sol-synapse':''}" cx="${x}" cy="${y}" r="${j%5===0?1.3:.68}" fill="${light}" style="--spark-delay:-${(j*.23).toFixed(2)}s"/>`}).join('')}${micro.map(([x,y],j)=>`<circle class="sol-micro-node" cx="${x}" cy="${y}" r="${j%7===0?1.05:.45}" fill="${light}" style="--spark-delay:-${(j*.19).toFixed(2)}s"/>`).join('')}${mesh.filter((_,j)=>j%4===0).map(([x,y],j)=>`<path class="sol-discharge" d="M ${x} ${y} l -3 2 2 2 -4 3 M ${x-3} ${y+2} l -2 -2" fill="none" stroke="${light}" stroke-width=".85" style="--spark-delay:-${(j*.33).toFixed(2)}s"/>`).join('')}</g>`;
 const status=labels.map((_,i)=>`${MCO_DISC[i]}: ${stateAt(i)==='current'?'atual':stateAt(i)==='done'?'concluída':'pendente'}`).join('; ');
 queueMicrotask(mcoSolarAttach);
 return `<svg class="mco-wheel mco-solar" viewBox="0 0 510 510" data-current="${s.position}" role="img" aria-label="${esc(`Ciclo ${s.round+1}, etapa ${s.position+1} de 9, ${s.cycles} ciclos concluídos. ${status}`)}"><style>.holo-orbital:has(.mco-solar){padding:0!important}.holo-orbital:has(.mco-solar) .holo-decoration{display:none!important}.holo-preview .holo-orbital .mco-solar{filter:none!important}.mco-solar text{font-family:inherit;text-anchor:middle}.mco-solar path{stroke-linecap:round}</style><defs>${colors}<radialGradient id="sol-sphere-shade" cx="25%" cy="18%" r="85%"><stop offset=".1" stop-color="#000" stop-opacity="0"/><stop offset=".6" stop-color="#000" stop-opacity=".04"/><stop offset="1" stop-color="#03151C" stop-opacity=".66"/></radialGradient><radialGradient id="sol-brain"><stop stop-color="#285966"/><stop offset=".36" stop-color="#17434E"/><stop offset=".74" stop-color="#0A2B35"/><stop offset="1" stop-color="#041B24"/></radialGradient><radialGradient id="sol-halo"><stop stop-color="#0F8B8D" stop-opacity=".2"/><stop offset="1" stop-color="#0F8B8D" stop-opacity="0"/></radialGradient></defs><g transform="translate(255 255)"><circle class="sol-core-halo" r="113" fill="url(#sol-halo)"/>${orbits(false)}<g class="sol-back-nodes">${planets.filter((_,i)=>initial.pts[i].z<0).join('')}</g><circle class="sol-core-glow" r="90" fill="none" stroke="#0F8B8D" stroke-width="8" opacity=".12"/><circle class="sol-core-gauge" r="91" fill="none" stroke="#6CB9B9" stroke-width=".9" stroke-dasharray="1 5"/><circle class="sol-core-orbit" r="96" fill="none" stroke="#43818B" stroke-width=".75" opacity=".55" stroke-dasharray="12 5 2 5"><animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur="36s" repeatCount="indefinite"/></circle>${hemisphere(1,'#6CB9B9','#D2F7F4')}${hemisphere(-1,'#F57C00','#FFB74D')}<path d="M 0 -69 V 67" stroke="#BED0D5" stroke-width=".7" opacity=".38"/>${orbits(true)}<g class="sol-front-nodes">${planets.filter((_,i)=>initial.pts[i].z>=0).join('')}</g>${labelMarkup}</g></svg>`;
}
function mcoCard(){
 if(!storageOk)return `<section class="card section"><h2>Órbita Ostensiva</h2><p class="red">Sincronização indisponível. Recarregue antes de concluir uma etapa.</p></section>`;
 let s;try{s=mcoState(records)}catch(e){return `<section class="card section"><h2>Órbita Ostensiva</h2><p class="red">${esc(e.message)}</p></section>`}
 const x=s.current,st=stat(x.id);let following=s.step+1;while(s.steps.has(following))following++;
 return `<section class="card mco-card"><div class="row mco-orbit-header"><h2 class="eyebrow mco-orbit-title">Órbita Ostensiva</h2><div class="mco-orbit-counters" aria-label="Progresso do ciclo"><div class="mco-orbit-stat"><span>Ciclos concluídos</span><strong class="num mco-orbit-total">${String(s.cycles).padStart(3,'0')}</strong></div><div class="mco-orbit-stat"><span>Etapa atual</span><strong class="num mco-orbit-step">${s.position+1}/9</strong></div></div></div>${mcoGraphic(s)}<div class="mco-legend"><span><i class="mco-dot current"></i>Atual</span><span><i class="mco-dot done"></i>Concluída</span><span><i class="mco-dot pending"></i>Pendente</span></div><div class="mco-subject"><div class="compact muted">${s.assigned.has(s.step)?'Etapa reaberta · ID preservado':'Disciplina atual'}</div><h2 class="yellow">${esc(x.disciplina)}</h2><button type="button" class="link strong" data-open="${x.id}"><span class="id">${x.id}</span> — ${esc(x.assunto)}</button><div class="compact muted">${fmt(st.r)} revisões · ${fmt(st.q)} questões · ${pct(st.p)}</div><button type="button" class="button mco-theory" data-theory="${esc(x.id)}">Ler aula</button></div><button type="button" class="primary mco-submit" id="mcoOpen">Concluir assunto</button><div class="row compact muted"><span>Próxima disciplina</span><strong>${esc(MCO_DISC[following%9])}</strong></div></section>`;
}
function mcoModal(){
 const s=mcoState(records);mcoDraft={step:s.step,subject:s.current.id};
 const d=document.createElement('dialog');d.id='mcoDialog';d.className='mco-dialog';d.setAttribute('aria-labelledby','mcoTitle');d.innerHTML=`<form id="mcoEntry" class="stack"><div class="row"><h2 id="mcoTitle">Concluir assunto</h2><button type="button" class="subtle" id="mcoCancel" aria-label="Fechar">Fechar</button></div><p><span class="id">${s.current.id}</span> — ${esc(s.current.assunto)}</p><fieldset class="mco-modes"><legend>Qual modalidade foi realizada?</legend><label><input type="radio" name="mcoMode" value="t" checked> Revisão teórica</label><label><input type="radio" name="mcoMode" value="a"> Revisão ativa</label><label><input type="radio" name="mcoMode" value="b"> Teórica e ativa</label></fieldset><div class="field" id="mcoTheory"><label for="mcoR">Quantas revisões teóricas?</label><input type="number" id="mcoR" min="1" max="100000" step="1" value="1" required></div><div id="mcoActive" hidden><div class="grid two"><div class="field"><label for="mcoA">Acertos</label><input type="number" id="mcoA" min="0" max="100000" step="1" required disabled></div><div class="field"><label for="mcoE">Erros</label><input type="number" id="mcoE" min="0" max="100000" step="1" required disabled></div></div><div class="row compact muted section"><span>Total de questões</span><strong id="mcoQ">—</strong></div></div><div class="mco-preview" id="mcoPreview" aria-live="polite"></div><p class="compact red" id="mcoError" role="alert"></p><button type="submit" class="primary" id="mcoConfirm">Confirmar lançamento</button></form>`;
 document.body.append(d);d.addEventListener('close',()=>{mcoDraft=null;d.remove()});d.addEventListener('cancel',ev=>{if(busy)ev.preventDefault()});d.addEventListener('input',mcoPreview);d.showModal();mcoPreview();
}
function mcoValues(){const mode=$('#mcoDialog input[name=mcoMode]:checked').value;return {mode,r:$('#mcoR').valueAsNumber,a:$('#mcoA').valueAsNumber,e:$('#mcoE').valueAsNumber};}
function mcoPreview(){const {mode,r,a,e}=mcoValues(),t=mode!=='a',q=mode!=='t';$('#mcoTheory').hidden=!t;$('#mcoActive').hidden=!q;$('#mcoR').disabled=!t;$('#mcoA').disabled=!q;$('#mcoE').disabled=!q;let valid=true;try{mcoPlan(records,mcoDraft,mode,r,a,e,today(),(()=>{let i=0;return ()=>`preview-${i++}`})())}catch{valid=false}$('#mcoQ').textContent=Number.isFinite(a+e)?fmt(a+e):'—';$('#mcoPreview').innerHTML=`<div class="row"><span>Revisões</span><strong class="green">${valid?'+'+fmt((t?r:0)+(q?1:0)):'—'}</strong></div><div class="row"><span>Questões</span><strong>${valid?'+'+fmt(q?a+e:0):'—'}</strong></div>${valid&&q?`<div class="row"><span>Desempenho da bateria</span><strong>${pct(100*a/(a+e))}</strong></div>`:''}<div class="row"><span>Avanço no ciclo</span><strong class="yellow">+1 etapa</strong></div>`;$('#mcoConfirm').disabled=!valid||busy||!storageOk;}
async function mcoSubmit(f){
 if(busy||!storageOk||!mcoDraft||!f.reportValidity())return;
 const v=mcoValues();let plan;try{plan=mcoPlan(records,mcoDraft,v.mode,v.r,v.a,v.e,today())}catch(e){$('#mcoError').textContent=e.message;return}
 if(plan.added.some(x=>records.some(y=>y.kind===x.kind&&y.subject===x.subject&&y.date===x.date&&y.r===x.r&&y.a===x.a&&y.e===x.e))&&!confirm('Já existe uma atividade idêntica neste dia. Confirma que esta é outra atividade efetivamente realizada?'))return;
 $('#mcoConfirm').disabled=true;$('#mcoCancel').disabled=true;f.querySelectorAll('input').forEach(x=>x.disabled=true);
 if(await commit(plan.next)){const d=$('#mcoDialog');d.close();render();notify('Assunto concluído. Revisões e questões registradas; ciclo atualizado.');}
 else{$('#mcoError').textContent='Gravação não confirmada. Feche e recarregue a página para conferir o estado na nuvem antes de tentar novamente.';$('#mcoCancel').disabled=false;}
}

function home(){let s=stats(records),items=BASE.map(x=>({...x,s:stat(x.id)}));return mcoCard()+`<div class="section">${metrics(s)}</div>`+progress(s)+(storageOk?moErrorCard(items):`<section class="card section"><h2>Inteligência de Erros</h2><p class="red">Dados indisponíveis. Recarregue a página antes de interpretar os indicadores.</p></section>`)+`<div class="section">${moCoverageCard(moCoverage(items,s.r),s)}</div><section class="card section" data-mo-fold="home-historical" data-mo-fold-default="closed"><div class="row"><h2>Patrimônio histórico</h2><span class="tag">Separado da nova base</span></div><div class="grid four section">${(HIST?[['Revisões',fmt(HIST.r)],['Questões',fmt(HIST.a+HIST.e)],['Acertos',fmt(HIST.a)],['Desempenho',pct(HIST.a+HIST.e?100*HIST.a/(HIST.a+HIST.e):null)]]:[['Histórico','Não informado']]).map(([l,v])=>`<div class="metric"><label>${l}</label><strong>${v}</strong></div>`).join('')}</div></section>`}
function opts(){return BASE.map(x=>`<option value="${x.id}" ${x.id===chosen?'selected':''}>${x.id} — ${esc(x.assunto)}</option>`).join('')}function dOpts(){return '<option value="">Todas as disciplinas</option>'+DISC.map(d=>`<option>${esc(d)}</option>`).join('')}function baseScreen(){return `<section class="card"><div class="toolbar"><input id="search" placeholder="ID, disciplina, lei ou artigo" aria-label="Buscar ID, disciplina, lei ou artigo"><select id="discipline" aria-label="Filtrar disciplina">${dOpts()}</select></div><div class="row compact muted"><span id="found"></span><span id="baseOrder">Ordem oficial</span></div><div class="tablewrap"><table><thead><tr><th>ID</th><th>Assunto / disciplina</th><th>Rev.</th><th>Questões</th><th>Desempenho</th><th></th></tr></thead><tbody id="rows"></tbody></table></div></section>`}function norm(x){return x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')}function renderRows(){const term=$('#search').value.trim();const d=$('#discipline').value;const items=intelligentSearch(term,d);$('#baseOrder').textContent=term?'Por relevância':'Ordem oficial';$('#found').textContent=`${items.length} de 179 assuntos`;$('#rows').innerHTML=items.map(x=>{const s=stat(x.id);return `<tr><td class="id">${x.id}</td><td><button class="link strong" data-open="${x.id}">${esc(x.assunto)}</button><div class="tag">${esc(x.disciplina)}</div></td><td class="num">${fmt(s.r)}</td><td class="num">${fmt(s.q)}</td><td class="num ${color(s.p)}">${s.p===null?'—':pct(s.p)}</td><td><button class="subtle mini" data-open="${x.id}">Abrir</button></td></tr>`}).join('')||'<tr><td colspan="6" class="empty">Nenhum assunto encontrado.</td></tr>'}
function oqProtected(x){return /^oq-/.test(x?.key||'')||/^mco-(0|[1-9]\d*)-\d{3}-quiz-[0-9a-f]{32}$/.test(x?.key||'')}
function historyList(kind){const all=records.filter(x=>kind==='rev'?(x.kind==='rev'||x.kind==='quiz'):x.kind==='quiz').reverse(),total=all.length,pages=Math.max(1,Math.ceil(total/HISTORY_PAGE_SIZE)),page=Math.max(0,Math.min(historyPages[kind]||0,pages-1));historyPages[kind]=page;const rows=all.slice(page*HISTORY_PAGE_SIZE,(page+1)*HISTORY_PAGE_SIZE);const pager=pages>1?`<div class="row section compact" aria-label="Paginação do histórico"><span class="muted">${fmt(page*HISTORY_PAGE_SIZE+1)}–${fmt(Math.min((page+1)*HISTORY_PAGE_SIZE,total))} de ${fmt(total)} lançamentos · Página ${fmt(page+1)}/${fmt(pages)}</span><div class="file-actions"><button type="button" class="subtle" data-history-kind="${kind}" data-history-page="0" ${page===0?'disabled':''}>Início</button><button type="button" class="subtle" data-history-kind="${kind}" data-history-page="${page-1}" ${page===0?'disabled':''}>Anterior</button><button type="button" class="subtle" data-history-kind="${kind}" data-history-page="${page+1}" ${page===pages-1?'disabled':''}>Próxima</button><button type="button" class="subtle" data-history-kind="${kind}" data-history-page="${pages-1}" ${page===pages-1?'disabled':''}>Fim</button></div></div>`:'';return `<section class="card history" data-mo-fold="history-${kind}" data-mo-fold-default="closed"><h2>Histórico de ${kind==='rev'?'revisões':'questões'}</h2>${!rows.length?'<div class="empty">Nenhum lançamento registrado.</div>':`<div class="tablewrap"><table><thead><tr><th>Data</th><th>Assunto</th>${kind==='rev'?'<th>Modalidade</th>':''}<th>Revisões</th>${kind==='quiz'?'<th>Acertos</th><th>Erros</th>':''}<th>Ações</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${esc(x.date.split('-').reverse().join('/'))}</td><td><span class="id">${x.subject}</span><div class="tag">${esc(topic(x.subject).assunto)}</div>${mcoLink(x)!==undefined?`<div class="tag yellow">Ciclo ${Math.floor(mcoLink(x)/9)+1} · etapa ${mcoLink(x)%9+1}</div>`:''}</td>${kind==='rev'?`<td>${x.kind==='quiz'?'Ativa (questões)':'Teórica'}</td>`:''}<td>${x.r}</td>${kind==='quiz'?`<td>${x.a}</td><td>${x.e}</td>`:''}<td><div class="hist-actions">${oqProtected(x)?'<span class="tag">Bloco homologado · protegido</span>':kind==='rev'&&x.kind==='quiz'?`<button class="subtle" data-edit="${x.key}">Corrigir bateria</button><div class="tag">Exclusão em Questões</div>`:`<button class="subtle" data-edit="${x.key}">Corrigir</button><button class="subtle danger" data-delete="${x.key}">Excluir</button>`}</div></td></tr>`).join('')}</tbody></table></div>${pager}`}</section>`}
function entry(kind){const old=records.find(x=>x.key===edit&&x.kind===kind);return `<section class="card form"><form id="entry" class="stack"><div class="row"><h2>${old?'Corrigir lançamento':kind==='rev'?'Registrar revisão teórica':'Registrar bateria de questões'}</h2>${old?'<button type="button" class="subtle" id="cancel">Cancelar</button>':''}</div><div class="field"><label for="subject">Assunto</label><select id="subject" required ${old&&mcoLink(old)!==undefined?'disabled':''}>${opts()}</select><button type="button" class="button" data-aula-selected="1">Ler aula do assunto</button>${!old?'<button type="button" class="subtle" data-cycle-subject="1">Usar ID vigente do ciclo</button><p id="cycleEntryHint" class="compact muted" aria-live="polite"></p>':''}${old&&mcoLink(old)!==undefined?'<p class="compact muted">Vinculado ao ciclo: o assunto é fixo. Corrija as quantidades ou exclua a atividade.</p>':''}</div><div class="field"><label for="date">Data</label><input type="date" id="date" required value="${old?.date||today()}"></div>${kind==='rev'?`<div class="field"><label for="r">Revisões concluídas</label><input id="r" type="number" min="1" max="100000" step="1" required value="${old?.r||1}"></div><div class="notice">Cada revisão teórica concluída soma uma revisão.</div>`:`<div class="grid two"><div class="field"><label for="a">Acertos</label><input id="a" type="number" min="0" max="100000" step="1" required value="${old?.a??''}"></div><div class="field"><label for="e">Erros</label><input id="e" type="number" min="0" max="100000" step="1" required value="${old?.e??''}"></div></div><div id="preview"></div>`}<button class="primary" type="submit" ${storageOk?'':'disabled'}>${old?'Salvar correção':'Confirmar lançamento'}</button></form></section>${historyList(kind)}`}
function entryHint(){const el=$('#cycleEntryHint'),sel=$('#subject');if(!el||!sel||edit)return;const s=mcoState(records);el.textContent=sel.value===s.current.id?'ID vigente '+s.current.id+' · ao confirmar, esta etapa será concluída e a animação ficará pendente no Início.':'ID vigente '+s.current.id+' · este lançamento será avulso, sem avançar o ciclo.'}
function quizPreview(){const a=Number($('#a').value)||0,e=Number($('#e').value)||0;let q=a+e,p=q>0?100*a/q:null;$('#preview').innerHTML=`<div class="grid two"><div class="card metric"><label>Questões</label><strong>${fmt(q)}</strong></div><div class="card metric"><label>Desempenho</label><strong class="${color(p)}">${pct(p)}</strong></div></div><p class="yellow compact section">${q>0?'+1 revisão automática ao salvar':'Informe acertos e erros.'}</p>`}
function rank(title,items){return `<section class="card" data-mo-fold="${title==='Melhores desempenhos'?'perf-best':'perf-worst'}"><div class="row"><h2>${title}</h2><span class="tag">TOP 10</span></div>${items.length?items.map((x,i)=>`<div class="rankrow"><span class="muted num">${i+1}º</span><div><button class="link strong" data-open="${x.id}"><span class="id">${x.id}</span> ${esc(x.assunto)}</button><div class="tag">${fmt(x.s.a)}/${fmt(x.s.q)} acertos · ${esc(x.disciplina)}</div></div><strong class="num ${color(x.s.p)}">${pct(x.s.p)}</strong></div>`).join(''):'<div class="empty">Aguardando questões.</div>'}</section>`}
function perf(){let items=BASE.map(x=>({...x,s:stat(x.id)})).filter(x=>x.s.q>0);let best=items.slice().sort((a,b)=>b.s.p-a.s.p||b.s.q-a.s.q||a.id.localeCompare(b.id)).slice(0,10),worst=items.slice().sort((a,b)=>a.s.p-b.s.p||b.s.q-a.s.q||a.id.localeCompare(b.id)).slice(0,10);let ds=DISC.map(d=>[d,stats(records.filter(x=>topic(x.subject).disciplina===d))]);return metrics(stats(records))+progress(stats(records))+`<section class="card section" data-mo-fold="perf-disciplines"><h2>Por disciplina</h2>${ds.map(([d,s])=>`<div class="discipline"><div class="row"><span class="strong">${esc(d)}</span><strong class="${color(s.p)} num">${pct(s.p)}</strong></div><div class="bar"><div class="fill" style="width:${s.p||0}%;background:var(--${s.p===null?'yellow':color(s.p)})"></div><div class="marker"></div></div><div class="compact muted">${fmt(s.r)} revisões · ${fmt(s.q)} questões · ${fmt(s.a)} acertos · ${fmt(s.e)} erros</div></div>`).join('')}</section><div class="grid two section">${rank('Melhores desempenhos',best)}${rank('Piores desempenhos',worst)}</div><p class="tag section">Somente assuntos com questões. Empates: maior amostra, depois ID. Confira o número de questões antes de concluir domínio.</p>`}
function study(){const x=topic(chosen),s=stat(chosen);return `<section class="card stack"><div class="field study-search"><label for="studySearch">Pesquisar assunto</label><input id="studySearch" type="search" placeholder="ID, disciplina, lei ou artigo" autocomplete="off" spellcheck="false" aria-describedby="studySearchStatus"><div id="studySearchStatus" class="compact muted" aria-live="polite">179 assuntos disponíveis · Ex.: 14751, CPP, CF art 144</div><div id="studyMatches" class="study-matches" hidden></div></div><div class="field"><label for="subject">Selecionar assunto</label><select id="subject">${opts()}</select></div><div><div class="id">${x.id}</div><h2>${esc(x.assunto)}</h2><div class="muted compact">${esc(x.disciplina)}</div></div><div class="grid four">${[['Revisões',fmt(s.r)],['Questões',fmt(s.q)],['Acertos',fmt(s.a)],['Desempenho',pct(s.p)]].map(([l,v])=>`<div class="metric"><label>${l}</label><strong style="font-size:23px">${v}</strong></div>`).join('')}</div>${lessonSlot(x.id)}<div class="file-actions">${quick('Registrar revisão','rev','primary')}${quick('Lançar questões','quiz')}</div></section>`}// Pesquisa 2.0: apenas metadados da matriz oficial, sem alterar IDs ou patrimônio.
function searchNorm(value){return norm(String(value??'')).replace(/[ºª°]/g,'').replace(/\b\d{1,3}(?:\.\d{3})+\b/g,m=>m.replace(/\./g,'' )).replace(/[–—−]/g,'-').replace(/\b(\d+)\s*\/\s*pmsc\s*\/\s*(\d{4})\b/g,'$1/$2').trim();}
function searchWords(value){return searchNorm(value).match(/[a-z]+|\d+[a-z]?(?:-\d*[a-z])?/g)||[];}
const SEARCH_ALIASES=[
 ['Legislação Institucional',['legislacao institucional','institucional']],
 ['Direito Constitucional',['direito constitucional','constitucional']],
 ['Português',['portugues','lingua portuguesa']],
 ['Direito Penal',['direito penal','penal']],
 ['Direito Processual Penal',['direito processual penal','direito processo penal','processual penal','processo penal']],
 ['Direito Penal Militar',['direito penal militar','penal militar']],
 ['Leis Especiais',['leis especiais','legislacao especial','legislacao penal especial']],
 ['Legislação de Trânsito',['legislacao de transito','legislacao transito','transito']],
 ['Informática',['informatica','tecnologia da informacao']]
].flatMap(([d,aliases])=>aliases.map(a=>({d,a}))).sort((a,b)=>b.a.length-a.a.length);
const SEARCH_CODES=[['cf','constituicao federal'],['ce/sc','constituicao estadual de santa catarina','constituicao estadual','ce sc'],['cpp','codigo de processo penal','codigo processo penal'],['cpm','codigo penal militar'],['cp','codigo penal'],['ctb','codigo de transito brasileiro','codigo de transito'],['eca','estatuto da crianca e do adolescente'],['lgpd','lei geral de protecao de dados']];
const SEARCH_CODE_TERMS=SEARCH_CODES.flatMap(([code,...aliases])=>aliases.map(a=>({code,a}))).sort((a,b)=>b.a.length-a.a.length);
function searchArticleRanges(value){const text=searchNorm(value),out=[];const pat=/\b(?:artigos?|arts?)\.?\s*(\d+)(?:\s*-\s*([a-z])\b)?(?:\s*(?:a|-)\s*(\d+)(?:\s*-\s*([a-z])\b)?)?/g;for(const m of text.matchAll(pat)){const lo=Number(m[1]),hi=m[3]?Number(m[3]):lo;out.push({lo,hi,ls:m[2]||'',hs:m[4]||(!m[3]?m[2]||'':'')});let rest=text.slice(m.index+m[0].length);const list=/^\s*(?:e|,)\s*(\d+)(?:\s*-\s*([a-z])\b)?/.exec(rest);if(list)out.push({lo:Number(list[1]),hi:Number(list[1]),ls:list[2]||'',hs:list[2]||''});}return out;}
const SEARCH_INDEX=BASE.map(x=>{const title=searchNorm(x.assunto),d=searchNorm(x.disciplina),code=SEARCH_CODES.find(([c])=>new RegExp('^'+c+'(?=\\s|,|$)').test(title))?.[0]||'';const laws=Array.from(title.matchAll(/\b(?:lei(?:\s+(?:estadual|complementar))?|decreto|portaria)\s*(?:n[.o]?\s*)?(\d+)\s*\/\s*(\d{4})/g),m=>({n:m[1],y:m[2]}));return {x,title,d,code,laws,words:searchWords(title+' '+d),articles:searchArticleRanges(title)};});
function searchArticleMatch(r,n,suffix){if(n<r.lo||n>r.hi)return false;if(!suffix)return !(n===r.lo&&r.ls);if(r.lo===r.hi){return r.ls!==''&&suffix>=r.ls&&suffix<=r.hs;}return (n===r.lo&&r.ls&&suffix>=r.ls)||(n===r.hi&&r.hs&&suffix<=r.hs);}
// Pesquisa 2.1: listas de artigos no mesmo contexto legal; busca somente na matriz.
function searchArticleQuery(value){
 const refs=[],text=value;
 const one=String.raw`(\d+)(?:\s*-\s*([a-z])\b|([a-z])\b|[ \t]+([a-z])\b(?!\s*(?:\d|(?:artigos?|arts?)\b)))?(?![a-z0-9])`;
 const prefix=/\b(?:artigos?|arts?)\.?\s*/g;
 const parseAt=(pos)=>{const m=new RegExp('^'+one).exec(text.slice(pos));if(!m)return null;const n=Number(m[1]),suffix=m[2]||m[3]||m[4]||'';return {n,suffix,end:pos+m[0].length};};
 let rest='',last=0,m;
 while((m=prefix.exec(text))){
  let r=parseAt(prefix.lastIndex);if(!r)continue;
  rest+=text.slice(last,m.index)+' ';let end=r.end;
  for(;;){
   const range=/^\s*(?:a|-)\s*(?=\d)/.exec(text.slice(end));
   if(range){const hi=parseAt(end+range[0].length);if(hi&&hi.n>=r.n){refs.push({n:r.n,suffix:r.suffix,hi:hi.n,hs:hi.suffix});end=hi.end;}else refs.push({n:r.n,suffix:r.suffix});}
   else refs.push({n:r.n,suffix:r.suffix});
   const sep=/^\s*(?:,|;|\be\b)\s*(?=\d)/.exec(text.slice(end));if(!sep)break;
   const next=parseAt(end+sep[0].length);if(!next)break;r=next;end=r.end;
  }
  last=end;prefix.lastIndex=end;
 }
 rest+=text.slice(last);return {refs:[...new Map(refs.map(r=>[JSON.stringify(r),r])).values()],rest:rest.trim()};
}
function searchReferenceMatch(r,a){
 if(a.hi===undefined)return searchArticleMatch(r,a.n,a.suffix);
 if(a.n===a.hi){if(!a.suffix&&!a.hs)return searchArticleMatch(r,a.n,'');if(a.suffix&&a.hs)return Array.from({length:26},(_,i)=>String.fromCharCode(97+i)).some(s=>s>=a.suffix&&s<=a.hs&&searchArticleMatch(r,a.n,s));}
 const lo=Math.max(r.lo,a.n),hi=Math.min(r.hi,a.hi);if(lo>hi)return false;
 if(lo<hi)return true;
 if(lo===a.n&&a.suffix){return Array.from({length:26},(_,i)=>String.fromCharCode(97+i)).some(s=>s>=a.suffix&&searchArticleMatch(r,lo,s));}
 if(lo===a.hi&&a.hs){return searchArticleMatch(r,lo,'')||Array.from({length:26},(_,i)=>String.fromCharCode(97+i)).some(s=>s<=a.hs&&searchArticleMatch(r,lo,s));}
 return searchArticleMatch(r,lo,'')||Array.from({length:26},(_,i)=>String.fromCharCode(97+i)).some(s=>searchArticleMatch(r,lo,s));
}
function intelligentSearch(value,discipline=''){
 const raw=searchNorm(value);const pool=SEARCH_INDEX.filter(e=>!discipline||e.x.disciplina===discipline);
 if(!raw)return pool.map(e=>e.x);
 const id=/^#\s*(\d{1,3})$/.exec(raw);if(id)return pool.filter(e=>e.x.id==='#'+id[1].padStart(3,'0')).map(e=>e.x);
 if(raw.startsWith('#'))return [];
 const exact= /^\d{1,3}$/.test(raw)?'#'+raw.padStart(3,'0'):null;
 const dis=SEARCH_ALIASES.find(({a})=>raw===a);if(dis)return pool.filter(e=>e.x.disciplina===dis.d).map(e=>e.x);
 let q=raw,scope='',code='';
 // Recognise compound names before shorter phrases; avoid interpreting "penal" in a law title as a scope.
 const prefix=SEARCH_ALIASES.find(({a})=>a.includes(' ')&&q.startsWith(a+' '));if(prefix){scope=prefix.d;q=q.slice(prefix.a.length).trim();}
 for(const alias of SEARCH_CODE_TERMS){if(q===alias.a||q.startsWith(alias.a+' ')){q=alias.code+q.slice(alias.a.length);break;}}
 const codeHit=SEARCH_CODES.find(([c])=>q===c||q.startsWith(c+' ')||q.startsWith(c+','));if(codeHit){code=codeHit[0];q=q.slice(code.length).replace(/^\s*,?\s*/,'');}
 const parsedArticles=searchArticleQuery(q),articles=parsedArticles.refs;q=parsedArticles.rest;const article=articles.length>0;
 const law=/\b(\d+)\s*\/\s*(\d{4})\b/.exec(q);if(law)q=q.replace(law[0],' ').trim();
 const tokens=searchWords(q).filter(w=>!['de','da','do','das','dos','e','n','no','numero'].includes(w));
 if(!tokens.length&&!scope&&!code&&!article&&!law)return [];
 const scores=[];for(const e of pool){if(scope&&e.x.disciplina!==scope)continue;if(code&&e.code!==code&&!(code==='lgpd'&&e.title.includes('lgpd')))continue;
  const matched=articles.filter(a=>e.articles.some(r=>searchReferenceMatch(r,a)));if(article&&!matched.length)continue;
  if(law&&!e.laws.some(l=>l.n===law[1]&&l.y===law[2]))continue;
  const exactId=!article&&!law&&!scope&&!code&&e.x.id===exact;
  const words=tokens.every(w=>/^\d/.test(w)?e.words.includes(w):e.words.some(t=>t===w||t.startsWith(w))||e.title.includes(w));
  if(!exactId&&!words)continue;
  let score=exactId?1000:0;
  if(article)score+=matched.length*120+matched.filter(a=>a.hi===undefined&&e.articles.some(r=>r.lo===a.n&&r.hi===a.n&&r.ls===a.suffix)).length*100;
  if(law)score+=100;else if(tokens.some(w=>e.laws.some(l=>l.n===w)))score+=80;
  if(q&&e.title.includes(q))score+=35;
  score+=tokens.reduce((s,w)=>s+(e.title.split(/[^a-z0-9]+/).includes(w)?8:e.words.includes(w)?3:0),0);
  scores.push({x:e.x,score});
 }
 return scores.sort((a,b)=>b.score-a.score||a.x.id.localeCompare(b.x.id)).map(e=>e.x);
}

function studyMatches(query){return intelligentSearch(query);}
function renderStudyMatches(){const input=$('#studySearch'),list=$('#studyMatches'),status=$('#studySearchStatus');if(!input||!list||!status)return;const q=input.value.trim(),items=studyMatches(q);status.textContent=`${items.length} de ${BASE.length} assuntos`;list.hidden=!q;list.innerHTML=q?(items.length?items.map(x=>`<button type="button" class="study-match" data-open="${x.id}"><span class="id">${x.id}</span><span><strong>${esc(x.assunto)}</strong><small>${esc(x.disciplina)}</small></span></button>`).join(''):'<p class="compact muted study-empty">Nenhum assunto encontrado. Tente outro termo.</p>'):'';}
function render(){const v=VIEWS.find(x=>x[0]===view);$('#heading').textContent=v[2];updateBack();$('#nav').innerHTML=VIEWS.map(x=>`<button data-go="${x[0]}" ${view===x[0]?'aria-current="page"':''}><span class="glyph" aria-hidden="true">${x[1]}</span>${x[2]}</button>`).join('');$('#screen').innerHTML=view==='home'?home():view==='base'?baseScreen():view==='rev'||view==='quiz'?entry(view):view==='perf'?perf():study();if(view==='base'){renderRows();$('#search').addEventListener('input',renderRows);$('#discipline').addEventListener('change',renderRows)}if(view==='rev'||view==='quiz')entryHint();if(view==='quiz'){quizPreview();$('#a').addEventListener('input',quizPreview);$('#e').addEventListener('input',quizPreview)}if(view==='study'){const search=$('#studySearch');search.addEventListener('input',renderStudyMatches);search.addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();const items=studyMatches(search.value);if(search.value.trim()&&items.length===1){go('study',items[0].id);}}});}}
// R16: histórico real de navegação, independente dos registros de estudo.
const NAV_MARK='mo-nav-v1';
let navDepth=0,navReady=false,navPending=false,overlay=null;
function validView(v){return VIEWS.some(x=>x[0]===v)}
function validNav(s){return s?.marker===NAV_MARK&&validView(s.view)&&!!topic(s.subject)&&Number.isSafeInteger(s.depth)&&s.depth>=0}
function navSnapshot(depth=navDepth,extra=null){return {marker:NAV_MARK,view,subject:chosen,edit,depth,overlay:extra,scroll:window.scrollY||0,query:view==='base'?$('#search')?.value||'':view==='study'?$('#studySearch')?.value||'':'',discipline:view==='base'?$('#discipline')?.value||'':''}}
function updateBack(){const b=$('#appBack');if(b)b.disabled=navDepth===0||navPending}
function navInit(restore=false){if(navReady)return;navReady=true;const h=window.history;if(!h)return;h.scrollRestoration='manual';const st=h.state;if(restore&&validNav(st)){navDepth=st.depth;view=st.view;chosen=st.subject;edit=records.some(r=>r.key===st.edit&&r.kind===view)?st.edit:null;}else{navDepth=0;h.replaceState(navSnapshot(0), '');}}
function saveRoute(){if(navReady&&window.history&&!overlay)window.history.replaceState(navSnapshot(),'')}
function go(v,id=chosen,entryEdit=null){if(!validView(v)||!topic(id)||navPending)return;navInit();if(view===v&&chosen===id&&edit===entryEdit&&!$('#screen .mo-embed')){if(v==='home')document.dispatchEvent(new CustomEvent('mo:home-entry'));return;}saveRoute();view=v;chosen=id;edit=entryEdit;overlay=null;navDepth++;window.history?.pushState(navSnapshot(navDepth),'');notify('');render();window.scrollTo(0,0);saveRoute();if(v==='home')document.dispatchEvent(new CustomEvent('mo:home-entry'));else if(v==='rev'||v==='quiz')document.dispatchEvent(new CustomEvent('mo:native-entry'))}
function backInApp(){if(navDepth<=0||navPending)return;navPending=true;updateBack();window.history.back()}
function restoreRoute(st){navDepth=st.depth;view=st.view;chosen=st.subject;edit=records.some(r=>r.key===st.edit&&r.kind===view)?st.edit:null;notify('');render();if(view==='base'){if($('#search'))$('#search').value=st.query||'';if($('#discipline'))$('#discipline').value=st.discipline||'';renderRows()}else if(view==='study'&&st.query){$('#studySearch').value=st.query;renderStudyMatches()}window.scrollTo(0,Number.isFinite(st.scroll)?st.scroll:0)}
function syncSettingsMotion(){
 const toggle=$('#settingsOrbitMotion'),status=$('#settingsOrbitStatus');if(!toggle||!status)return;
 const reduced=mcoSolarPreference.matches||document.body.classList.contains('holo-still');
 toggle.checked=!reduced&&!mcoSolarManualPaused;toggle.disabled=reduced;
 const msg=reduced?'Redução de movimento ativa no sistema ou na interface.':mcoSolarManualPaused?'Pausado por sua preferência.':'Movimento habilitado quando a Órbita estiver visível.';
 if(status.textContent!==msg)status.textContent=msg;
}
function showSettings(){
 if($('#settingsDialog'))return;const d=document.createElement('dialog');d.id='settingsDialog';d.className='mco-dialog settings-dialog';d.setAttribute('aria-labelledby','settingsTitle');
 d.innerHTML=`<div class="stack"><div class="row settings-head"><h2 id="settingsTitle">Configurações</h2><button type="button" id="settingsClose" class="subtle app-icon" aria-label="Fechar configurações">×</button></div>
 <p class="settings-note">Preferências deste navegador. Não alteram seu progresso.</p>
 <section class="settings-group" aria-labelledby="settingsVisual"><h3 id="settingsVisual">Interface</h3><label class="settings-control" for="settingsOrbitMotion"><span><strong>Movimento da Órbita</strong><small>Órbita e transferência neural visual</small></span><input id="settingsOrbitMotion" type="checkbox" role="switch" aria-describedby="settingsOrbitStatus"></label><p id="settingsOrbitStatus" class="settings-note" role="status"></p></section>
 <section class="settings-group" aria-labelledby="settingsRead"><h3 id="settingsRead">Leitura</h3><label class="settings-control" for="settingsFont"><span><strong>Fonte das aulas</strong><small>Também ajustável durante a leitura</small></span><select id="settingsFont">${Array.from({length:13},(_,i)=>'<option value="'+(14+i)+'">'+(14+i)+' px</option>').join('')}</select></label></section>
 <section class="settings-group" aria-labelledby="settingsAccount"><h3 id="settingsAccount">Conta e método</h3><div class="settings-meta"><span class="muted">Meta de desempenho</span><strong class="yellow">95%</strong></div><div class="settings-meta"><span class="muted">Sessão</span><strong>Acesso privado</strong></div><button type="button" class="subtle danger" id="logout">Sair da conta</button></section>
 <p id="settingsFeedback" class="settings-note" role="status"></p></div>`;
 document.body.append(d);const font=d.querySelector('#settingsFont'),toggle=d.querySelector('#settingsOrbitMotion'),feedback=d.querySelector('#settingsFeedback');
 let size=17;try{size=Math.min(26,Math.max(14,parseInt(localStorage.getItem('mo_aula_fonte'),10)||17))}catch{}font.value=String(size);
 toggle.addEventListener('change',()=>{if(toggle.disabled)return;mcoSolarManualPaused=!toggle.checked;try{localStorage.setItem('mo_orbita_pausada',mcoSolarManualPaused?'1':'0');feedback.textContent='Preferência salva neste navegador.'}catch{feedback.textContent='Alteração aplicada nesta sessão; armazenamento local indisponível.'}mcoSolarSync()});
 font.addEventListener('change',()=>{const n=Number(font.value);if(!Number.isInteger(n)||n<14||n>26)return;try{localStorage.setItem('mo_aula_fonte',String(n));feedback.textContent='Fonte salva para a próxima abertura de aula.'}catch{font.value=String(size);feedback.textContent='Não foi possível salvar a fonte neste navegador.';return}size=n});
 syncSettingsMotion();d.addEventListener('cancel',e=>{e.preventDefault();backInApp()});d.showModal()
}
function closeSettings(){const d=$('#settingsDialog');if(d){d.close();d.remove()}}
function openSettings(){if(overlay||navPending)return;navInit();saveRoute();overlay={kind:'settings'};navDepth++;window.history.pushState(navSnapshot(navDepth,overlay),'');showSettings();updateBack()}
function showReader(f){return window.MO_PDF.open(f,fetchLessonBlob,null)}
async function openReader(f){if(!f||!window.MO_PDF||navPending)return;navInit();saveRoute();overlay={kind:'pdf',key:f.key,subject:f.subject};navDepth++;window.history.pushState(navSnapshot(navDepth,overlay),'');updateBack();try{await showReader(f)}catch(e){const message=e.message||'Não foi possível abrir o PDF.';overlay=null;window.history.replaceState(navSnapshot(),'');notify(message)}}
window.addEventListener?.('popstate',ev=>{if(!navReady||$('#app')?.hidden)return;navPending=false;const previous=overlay;closeSettings();window.MO_PDF?.close?.(false);window.MO_AULA?.close?.(false);overlay=null;if(previous&&['aula','pdf','settings'].includes(previous.kind)&&validNav(ev.state)&&!ev.state.overlay&&ev.state.view===view&&ev.state.subject===chosen&&ev.state.edit===edit&&ev.state.depth===navDepth-1){navDepth=ev.state.depth;updateBack();return;}if(!validNav(ev.state)){navDepth=0;view='home';chosen=BASE[0].id;edit=null;render();window.history.replaceState(navSnapshot(),'');return;}restoreRoute(ev.state);const layer=ev.state.overlay;if(layer?.kind==='settings'){overlay=layer;showSettings()}else if(layer?.kind==='pdf'){const f=materials.find(x=>x.key===layer.key&&x.subject===(layer.subject||chosen));if(f&&window.MO_PDF?.isPDF(f)){overlay=layer;showReader(f).catch(e=>notify(e.message));}}else if(layer?.kind==='aula'&&topic(layer.subject)){const n=nativeLessons.get(layer.subject);if(!layer.version||n?.version===layer.version){overlay=layer;showNative(layer.subject,layer.version?n:null)}}updateBack()});
document.addEventListener('mo:pdfclose',()=>{if(overlay?.kind==='pdf'&&!navPending)backInApp()});
function showNative(id,n){const x=topic(id),meta=n||{title:x.assunto,message:nativeReady?'Aula nativa em produção para este ID.':'Catálogo não confirmado. Recarregue para conferir.'};return window.MO_AULA.open(x,meta,n?()=>fetchNative(n):null)}
async function openNative(id,n){if(!topic(id)||overlay||navPending||!window.MO_AULA)return;navInit();saveRoute();overlay={kind:'aula',subject:id,version:n?.version||null};navDepth++;window.history.pushState(navSnapshot(navDepth,overlay),'');updateBack();try{await showNative(id,n)}catch(e){notify('Leitor indisponível.');backInApp();}}
document.addEventListener('mo:aulaclose',()=>{if(overlay?.kind==='aula'&&!navPending)backInApp()});
async function openTheory(id){if(!topic(id)||!user||navPending||overlay)return;const n=nativeLessons.get(id);if(n){await openNative(id,n);return;}const list=legacyFor(id);if(list.length===1){await openReader(list[0]);return;}if(list.length>1){go('study',id);if($('#screen')?.querySelector('iframe'))render();return;}await openNative(id,null);}
window.MO_OPEN_AULA=id=>openTheory(id);
document.addEventListener('click',async ev=>{const b=ev.target.closest('button');if(!b)return;const d=b.dataset;if(b.id==='appBack'||b.id==='settingsClose'){backInApp();return}if(b.id==='settingsOpen'){openSettings();return}if(d.historyKind){const k=d.historyKind,n=Number(d.historyPage);if((k==='rev'||k==='quiz')&&view===k&&Number.isSafeInteger(n)&&n>=0&&!b.disabled){historyPages[k]=n;render();document.querySelector('.history')?.scrollIntoView({block:'start'});}return}if(b.id==='mcoOpen'){if(storageOk&&!busy&&!$('#mcoDialog'))mcoModal();return}if(b.id==='mcoCancel'){if(!busy)$('#mcoDialog')?.close();return}if(b.id==='logout'){try{await api('/api/logout',{method:'POST'});window.history.replaceState(null,'');location.reload()}catch(e){notify(e.message)}return}if(d.theory){await openTheory(d.theory);return}if(d.go){const entryNav=['rev','quiz'].includes(d.go)&&b.closest('#nav');go(d.go,entryNav&&storageOk?mcoState(records).current.id:chosen);return}if(d.cycleSubject){if(storageOk&&!edit){chosen=mcoState(records).current.id;$('#subject').value=chosen;entryHint();saveRoute()}return}if(d.open){if(view==='study')go('study',d.open);else await openTheory(d.open);return}if(d.aulaSelected){await openTheory($('#subject')?.value);return}if(d.edit){const r=records.find(x=>x.key===d.edit);if(oqProtected(r)){notify('Bloco homologado protegido contra alteração direta.');return}if(r){go(r.kind,r.subject,r.key)}return}if(b.id==='cancel'){edit=null;render();saveRoute();return}if(d.delete){const old=records.find(x=>x.key===d.delete);if(!old)return;if(oqProtected(old)){notify('Bloco homologado protegido contra exclusão direta.');return}const linked=mcoLink(old)!==undefined,last=linked&&!records.some(x=>x.key!==old.key&&mcoLink(x)===mcoLink(old));if(confirm(last?'Excluir este lançamento? A etapa vinculada será reaberta; demais etapas serão preservadas.':'Excluir este lançamento? Os totais serão recalculados.')){if(await commit(mcoDelete(records,d.delete))){edit=null;render();notify(last?'Lançamento excluído. Etapa reaberta.':'Lançamento excluído.')}}return}if(d.readFile){const f=materials.find(x=>x.key===d.readFile);if(f&&window.MO_PDF){try{await openReader(f)}catch(e){notify(e.message)}}return}});
document.addEventListener('change',ev=>{if(ev.target.id==='subject'){if(view==='study'){go('study',ev.target.value)}else{chosen=ev.target.value;entryHint();saveRoute()}}});
document.addEventListener('submit',async ev=>{ev.preventDefault();const f=ev.target;if(f.id==='mcoEntry'){await mcoSubmit(f);return}if(f.id==='entry'){if(!f.reportValidity())return;const kind=view,subject=$('#subject').value,date=$('#date').value;if(!topic(subject)||!date)return;let r=kind==='rev'?Number($('#r').value):1,a=kind==='quiz'?Number($('#a').value):0,e=kind==='quiz'?Number($('#e').value):0;if(![r,a,e].every(n=>Number.isSafeInteger(n)&&n>=0)||r<1||(kind==='quiz'&&a+e===0)){notify('Informe valores inteiros válidos e ao menos uma questão.');return}const old=records.find(x=>x.key===edit);if(oqProtected(old)){notify('Bloco homologado protegido contra alteração direta.');return}if(old&&mcoLink(old)!==undefined&&old.subject!==subject){notify('O assunto vinculado ao ciclo não pode ser alterado.');return}if(edit&&!old){notify('Lançamento não encontrado. Recarregue antes de corrigir.');return}const x={...(old||{}),kind,subject,date,r,a,e};if(!old&&records.some(y=>y.kind===kind&&y.subject===subject&&y.date===date&&y.r===r&&y.a===a&&y.e===e)&&!confirm('Já existe um lançamento idêntico neste dia. Confirmar que esta é outra atividade?'))return;let plan;try{plan=mcoEntryPlan(records,x,old)}catch(e){notify(e.message);return}if(await commit(plan.next)){const was=!!old;if(!was){historyPages.rev=0;historyPages.quiz=0;}edit=null;chosen=subject;render();notify(was?'Correção salva. Totais recalculados.':plan.advanced?'Atividade registrada. Etapa concluída; a Transferência Neural será exibida ao retornar ao Início.':kind==='quiz'?'Questões registradas e +1 revisão contabilizada.':'Revisões registradas.');}}});
async function start(){
 const login=$('#login'),message=$('#loginMessage'),app=$('#app');storageOk=false;
 if(!window.MO_CONFIG?.url||!window.MO_CONFIG?.publishableKey||!window.supabase){message.textContent='Configure a URL e a chave publicável em config.js. Verifique a conexão com a internet.';return;}
 try{client=window.MO_SESSION_CLIENT||(window.MO_SESSION_CLIENT=window.supabase.createClient(window.MO_CONFIG.url,window.MO_CONFIG.publishableKey,{auth:{detectSessionInUrl:false}}));}catch(e){message.textContent='Configuração inválida.';return;}
 async function enter(){try{user=requireOK(await client.auth.getUser()).user;if(!user)return;const allowed=requireOK(await client.from('mo_owner').select('user_id').eq('user_id',user.id).maybeSingle());if(!allowed){await client.auth.signOut();throw Error('Conta não autorizada.');}
  login.hidden=true;app.hidden=false;if(!await read())return;try{await reloadLessons()}catch(e){notify(e.message)}await reloadNative();navInit(true);render();saveRoute();const u=new URL(location.href),id=u.searchParams.get('aula');if(id&&topic(id)){u.searchParams.delete('aula');window.history.replaceState(navSnapshot(),'',u.href);await openTheory(id)}
 }catch(e){login.hidden=false;app.hidden=true;message.textContent=e.message;}}
 $('#loginForm').addEventListener('submit',async e=>{e.preventDefault();e.stopPropagation();const button=$('#loginSubmit');button.disabled=true;message.textContent='';try{requireOK(await client.auth.signInWithPassword({email:$('#email').value,password:$('#password').value}));$('#password').value='';await enter();}catch(err){message.textContent=err.message;}finally{button.disabled=false;}});
 const session=await client.auth.getSession();if(session.data?.session)await enter();else message.textContent='Entre com a conta privada autorizada.';
}
start();
