
'use strict';
const BASE=window.MO_BASE;
const DISC=[...new Set(BASE.map(x=>x.disciplina))];
const TOPIC_BY_ID=new Map(BASE.map(x=>[x.id,x]));
let HIST=null;
const HISTORY_PAGE_SIZE=100;const historyPages={rev:0,quiz:0};
const VIEWS=[['home','<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>','Painel Geral',''],['base','<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 3v18M8 9h13M8 15h13"/></svg>','BASE 179','179 assuntos · 9 disciplinas · ordem oficial.'],['rev','<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 7v5h-5M20 12a8 8 0 1 0-2 6"/></svg>','Revisões','Registre revisões concluídas por assunto.'],['quiz','<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="m8 8 1 1 2-2M13 8h3m-8 6 1 1 2-2m2 1h3"/></svg>','Questões','Lance acertos e erros; cada bateria soma uma revisão.'],['perf','<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 3v17h17M8 16v-4m5 4V8m5 8V5"/></svg>','Desempenho','Resultados gerais, por disciplina e por assunto.'],['study','<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 5h7l2 2h9v13H3zM12 10v7m-3-4h6"/></svg>','Núcleo de Estudo','Acervo de aulas e materiais vinculado aos IDs.']];
let records=[],materials=[],view='home',chosen=BASE[0].id,edit=null,db=null,studySeq=0,storageOk=true;
const $=s=>document.querySelector(s);const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const fmt=n=>Number(n).toLocaleString('pt-BR');const pct=n=>n===null?'Não aferido':n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+'%';const empty=()=>({r:0,a:0,e:0});const today=()=>new Date().toLocaleDateString('sv-SE');const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
function notify(msg){$('#notice').textContent=msg||''}function topic(id){return TOPIC_BY_ID.get(id)}function add(s,x){s.r+=x.r||0;s.a+=x.a||0;s.e+=x.e||0;return s}function stats(rs){const s=rs.reduce(add,empty());s.q=s.a+s.e;s.p=s.q?100*s.a/s.q:null;return s}function stat(id){return stats(records.filter(r=>r.subject===id))}function color(p){return p===null?'muted':p===100?'green':p>=95?'yellow':'red'}function status(p){return p===null?'Não aferido':p===100?'Gabaritado':p>=95?'Meta atingida':'Abaixo da meta'}let version=0,busy=false;
let client, user;
function requireOK(result){if(result.error)throw Error(result.error.message);return result.data;}
async function read(){try{
 const state= requireOK(await client.from('mo_state').select('records,version').eq('user_id',user.id).single());
 mcoState(state.records);records=state.records;version=state.version;
 HIST=requireOK(await client.from('mo_history').select('r,a,e').eq('user_id',user.id).maybeSingle());storageOk=true;return true;
}catch(e){storageOk=false;notify(e.message);return false}}
async function commit(next){if(!storageOk||busy){notify('Aguarde ou recarregue a página.');return false}busy=true;try{
 mcoTransition(records,next);
 const row=requireOK(await client.from('mo_state').update({version:version+1,records:next}).eq('user_id',user.id).eq('version',version).select('version').maybeSingle());
 if(!row){storageOk=false;throw Error('Conflito de sincronização. Recarregue a página antes de registrar novamente.');}
 version=row.version;records=next;return true;
}catch(e){storageOk=false;notify(e.message);return false}finally{busy=false}}
async function reloadLessons(){let list=[],from=0;for(;;){const page=requireOK(await client.from('mo_lessons').select('key,subject,title,name,size,date,path,sha256').eq('user_id',user.id).order('date',{ascending:false}).order('key').range(from,from+499));list.push(...page);if(page.length<500)break;from+=500;}materials=list;db=true;}
async function api(path,options={}){
 if(path==='/api/logout'){requireOK(await client.auth.signOut());return;}
 if(path==='/api/lessons'&&options.method==='POST'){
  const f=options.body, file=f.get('file'), key=f.get('key'), subject=f.get('subject');
  if(!file||file.size<1||file.size>20*1024*1024)throw Error('Arquivo vazio ou acima de 20 MB.');
  const bytes=await file.arrayBuffer();const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(materials.some(x=>x.subject===subject&&x.sha256===hash))throw Error('Arquivo já anexado a este assunto.');
  const objectPath=user.id+'/'+key;const bucket=client.storage.from('mo-aulas');
  requireOK(await bucket.upload(objectPath,file,{contentType:'application/octet-stream',upsert:false}));
  try{requireOK(await client.from('mo_lessons').insert({user_id:user.id,key,subject,title:String(f.get('title')).slice(0,200),name:file.name.slice(0,255),size:file.size,date:today(),path:objectPath,sha256:hash}));}
  catch(e){
   // Resposta perdida não prova que o INSERT falhou. Nunca apagar o objeto nessa condição.
   const check=await client.from('mo_lessons').select('path,sha256').eq('user_id',user.id).eq('key',key).maybeSingle();
   if(!check.error&&check.data?.path===objectPath&&check.data?.sha256===hash)return;
   throw Error('Envio não conciliado. Objeto preservado para recuperação; confira o acervo antes de reenviar. '+e.message);
  }return;
 }
 if(path.startsWith('/api/lessons/')&&options.method==='DELETE'){
  const key=decodeURIComponent(path.split('/').pop()),f=materials.find(x=>x.key===key);if(!f)throw Error('Material inexistente.');
  const removed=requireOK(await client.from('mo_lessons').delete().eq('user_id',user.id).eq('key',key).select('key').maybeSingle());
  if(!removed)throw Error('Exclusão de metadados não confirmada. Objeto preservado.');
  const cleanup=await client.storage.from('mo-aulas').remove([f.path]);
  if(cleanup.error)throw Error('Registro removido; objeto preservado para reconciliação do acervo.');
  return;
 }throw Error('Operação desconhecida.');
}
async function fetchLessonBlob(f){return requireOK(await client.storage.from('mo-aulas').download(f.path));}
async function downloadLesson(f){const blob=await fetchLessonBlob(f);const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function metrics(s){return `<div class="grid four">${[['Revisões',s.r,''],['Questões',s.q,''],['Acertos',s.a,'green'],['Erros',s.e,'red']].map(([l,v,c])=>`<div class="card metric"><label>${l}</label><strong class="${c}">${fmt(v)}</strong></div>`).join('')}</div>`}function progress(s){return `<section class="card section"><div class="row"><h2>Desempenho geral</h2><span class="${color(s.p)} compact">${status(s.p)}</span></div><div class="metric"><strong class="${color(s.p)}">${pct(s.p)}</strong></div><div class="bar"><div class="fill" style="width:${s.p||0}%;background:var(--${s.p===null?'yellow':color(s.p)})"></div><div class="marker"></div></div><div class="row compact muted"><span>${fmt(s.a)} de ${fmt(s.q)} questões</span><span>Meta 95%</span></div></section>`}function quick(label,v,cls='button'){return `<button type="button" class="${cls}" data-go="${v}">${label}</button>`}function moCoverage(items,totalRevisions){
  const n=items.length;
  const covered=items.filter(x=>x.s.r>0).length;
  return {n,covered,coverage:n?100*covered/n:0,average:n?totalRevisions/n:0,goal:n*5,progress:n?Math.min(100,100*totalRevisions/(n*5)):0};
}
function moAlerts(items){
  return items.filter(x=>x.s.q>=50 && 5*x.s.a<4*x.s.q)
    .sort((a,b)=>a.s.p-b.s.p||a.id.localeCompare(b.id));
}
function moCoverageCard(c,s){return `<section class="card"><div class="eyebrow">BASE 179</div><h2>Seu estudo atual</h2><div class="section row"><span>Assuntos revisados</span><strong class="num">${fmt(c.covered)}/${fmt(c.n)}</strong></div><div class="bar" role="progressbar" aria-label="Cobertura de assuntos" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${c.coverage}"><div class="fill" style="width:${c.coverage}%;background:var(--yellow)"></div></div><div class="row compact muted"><span>Cobertura: ${pct(c.coverage)}</span><span>Meta 100%</span></div><div class="section row"><span>Média de revisões por assunto</span><strong class="num yellow">${c.average.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})}</strong></div><div class="bar" role="progressbar" aria-label="Progresso da meta de revisões" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${c.progress}"><div class="fill" style="width:${c.progress}%;background:var(--yellow)"></div></div><div class="row compact muted"><span>${fmt(s.r)} de ${fmt(c.goal)} revisões</span><span>Meta 5,00</span></div><div class="file-actions section">${quick('Registrar revisão','rev','primary')}${quick('Lançar questões','quiz')}</div></section>`}
function moErrorCard(items){const alerts=moAlerts(items),eligible=items.filter(x=>x.s.q>=50).length;const row=x=>`<div class="discipline"><div class="row"><span class="id">${esc(x.id)}</span><strong class="red num">${x.s.p>=79.995?'&lt; 80%':pct(x.s.p)}</strong></div><div class="strong">${esc(x.assunto)}</div><div class="compact muted">${esc(x.disciplina)} · ${fmt(x.s.q)} questões · ${fmt(x.s.a)} acertos · ${fmt(x.s.e)} erros</div><div class="file-actions"><button type="button" class="primary" data-open="${esc(x.id)}">Revisar assunto</button></div></div>`;return `<section class="card section"><div class="row"><h2>Inteligência de Erros</h2><span class="${alerts.length?'red':'muted'} compact">${alerts.length?fmt(alerts.length)+' alerta(s)':'Sem alertas ativos'}</span></div><p class="compact muted">Revisão prioritária: abaixo de 80% com pelo menos 50 questões acumuladas por ID.</p><div class="compact muted">${fmt(eligible)} de ${fmt(items.length)} assuntos com amostra suficiente.</div>${alerts.length?alerts.slice(0,3).map(row).join('')+(alerts.length>3?`<details class="section"><summary>Ver mais ${fmt(alerts.length-3)} alerta(s)</summary>${alerts.slice(3).map(row).join('')}</details>`:''):`<p class="section muted">${eligible?'Nenhum assunto elegível abaixo do limite.':'Aguardando amostra mínima para análise.'}</p>`}</section>`}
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
function mcoPoint(r,a){const z=a*Math.PI/180;return [180+r*Math.cos(z),180+r*Math.sin(z)]}
function mcoGraphic(s){
 const pt=(r,a)=>mcoPoint(r,a).join(' '),segments=MCO_LABELS.map((lines,i)=>{const a=i*40-90,b=a+40,mid=a+20,done=s.steps.has(s.round*9+i),state=i===s.position?'current':done?'done':'pending';const [tx,ty]=mcoPoint(129,mid),nx=tx,ny=ty-(lines.length*11)/2-7;
 const d=`M ${pt(169,a+1.5)} A 169 169 0 0 1 ${pt(169,b-1.5)} L ${pt(89,b-1.5)} A 89 89 0 0 0 ${pt(89,a+1.5)} Z`;
 return `<g class="mco-${state}"><path class="mco-depth" d="${d}" transform="translate(0 2.5)"/><path class="mco-face" d="${d}"/><text class="mco-number" x="${nx}" y="${ny+3}">${String(i+1).padStart(2,'0')}</text>${lines.map((line,j)=>`<text class="mco-label${line.length>11?' mco-label-tight':''}" x="${tx}" y="${ty+(j-(lines.length-1)/2)*11+5}">${line}</text>`).join('')}</g>`}).join('');
 return `<svg class="mco-wheel" viewBox="0 0 360 360" role="img" aria-label="Ciclo ${s.round+1}, etapa ${s.position+1} de 9, ${s.cycles} ciclos concluídos. ${esc(s.current.disciplina)}"><defs><linearGradient id="mcoGold" x1="0" y1="0" x2="0.7" y2="1"><stop stop-color="#ffd04a"/><stop offset=".45" stop-color="#ffc400"/><stop offset="1" stop-color="#e9b100"/></linearGradient><linearGradient id="mcoSlate" x1="0" y1="0" x2=".7" y2="1"><stop stop-color="#2b2c2e"/><stop offset="1" stop-color="#222326"/></linearGradient><linearGradient id="mcoGreen" x1="0" y1="0" x2=".7" y2="1"><stop stop-color="#234c37"/><stop offset="1" stop-color="#1a392a"/></linearGradient><radialGradient id="mcoHub" cx="50%" cy="58%" r="64%"><stop stop-color="#171719"/><stop offset=".71" stop-color="#111113"/><stop offset="1" stop-color="#09090b"/></radialGradient><linearGradient id="mcoEdge" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffffff" stop-opacity=".20"/><stop offset=".38" stop-color="#ffffff" stop-opacity=".075"/><stop offset="1" stop-color="#000000" stop-opacity=".65"/></linearGradient><linearGradient id="mcoGoldEdge" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffefbb" stop-opacity=".92"/><stop offset=".45" stop-color="#ffe29a" stop-opacity=".3"/><stop offset="1" stop-color="#987000" stop-opacity=".7"/></linearGradient><radialGradient id="mcoRecess" cx="50%" cy="60%" r="63%"><stop offset=".69" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".60"/></radialGradient></defs>${segments}<circle class="mco-hub-rim" cx="180" cy="181" r="85"/><circle class="mco-hub" cx="180" cy="180" r="83" fill="url(#mcoHub)"/><circle class="mco-recess" cx="180" cy="180" r="82" fill="url(#mcoRecess)" pointer-events="none"/><text class="mco-center-label" x="180" y="141">CICLOS CONCLUÍDOS</text><text class="mco-count" x="180" y="179">${String(s.cycles).padStart(3,'0')}</text><path d="M 143 191 H 217" stroke="#38383d"/><text class="mco-position" x="180" y="212">${s.position+1}/9</text><text class="mco-center-label" x="180" y="228">ETAPA ATUAL</text></svg>`;
}
function mcoCard(){
 if(!storageOk)return `<section class="card section"><h2>Ciclo Ostensivo 1.0</h2><p class="red">Sincronização indisponível. Recarregue antes de concluir uma etapa.</p></section>`;
 let s;try{s=mcoState(records)}catch(e){return `<section class="card section"><h2>Ciclo Ostensivo 1.0</h2><p class="red">${esc(e.message)}</p></section>`}
 const x=s.current,st=stat(x.id);let following=s.step+1;while(s.steps.has(following))following++;
 return `<section class="card mco-card"><div class="row"><div class="eyebrow">Ciclo Ostensivo 1.0</div><span class="mco-infinity" aria-label="Ciclo infinito">∞</span></div><div class="row compact muted"><span>Pré-concurso · ${s.covered<179?'Cobertura integral':'Consolidação'}</span><span>Ciclo ${String(s.round+1).padStart(3,'0')}</span></div>${mcoGraphic(s)}<div class="mco-legend"><span><i class="mco-dot current"></i>Atual</span><span><i class="mco-dot done"></i>Concluída</span><span><i class="mco-dot pending"></i>Pendente</span></div><div class="mco-divider"></div><div class="row compact muted"><span>Etapas concluídas</span><strong class="num">${fmt(s.completed)}</strong></div><div class="mco-subject"><div class="compact muted">${s.assigned.has(s.step)?'Etapa reaberta · ID preservado':'Disciplina atual'}</div><h2 class="yellow">${esc(x.disciplina)}</h2><button type="button" class="link strong" data-open="${x.id}"><span class="id">${x.id}</span> — ${esc(x.assunto)}</button><div class="compact muted">${fmt(st.r)} revisões · ${fmt(st.q)} questões · ${pct(st.p)}</div><button type="button" class="button mco-theory" data-theory="${esc(x.id)}">Abrir teoria</button></div><button type="button" class="primary mco-submit" id="mcoOpen">Concluir assunto</button><div class="row compact muted"><span>Próxima disciplina</span><strong>${esc(MCO_DISC[following%9])}</strong></div></section>`;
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

function home(){let s=stats(records),items=BASE.map(x=>({...x,s:stat(x.id)}));return mcoCard()+`<div class="section">${metrics(s)}</div>`+progress(s)+(storageOk?moErrorCard(items):`<section class="card section"><h2>Inteligência de Erros</h2><p class="red">Dados indisponíveis. Recarregue a página antes de interpretar os indicadores.</p></section>`)+`<div class="section">${moCoverageCard(moCoverage(items,s.r),s)}</div><section class="card section"><div class="row"><h2>Patrimônio histórico</h2><span class="tag">Separado da nova base</span></div><div class="grid four section">${(HIST?[['Revisões',fmt(HIST.r)],['Questões',fmt(HIST.a+HIST.e)],['Acertos',fmt(HIST.a)],['Desempenho',pct(HIST.a+HIST.e?100*HIST.a/(HIST.a+HIST.e):null)]]:[['Histórico','Não informado']]).map(([l,v])=>`<div class="metric"><label>${l}</label><strong>${v}</strong></div>`).join('')}</div></section>`}
function opts(){return BASE.map(x=>`<option value="${x.id}" ${x.id===chosen?'selected':''}>${x.id} — ${esc(x.assunto)}</option>`).join('')}function dOpts(){return '<option value="">Todas as disciplinas</option>'+DISC.map(d=>`<option>${esc(d)}</option>`).join('')}function baseScreen(){return `<section class="card"><div class="toolbar"><input id="search" placeholder="ID, disciplina, lei ou artigo" aria-label="Buscar ID, disciplina, lei ou artigo"><select id="discipline" aria-label="Filtrar disciplina">${dOpts()}</select></div><div class="row compact muted"><span id="found"></span><span id="baseOrder">Ordem oficial</span></div><div class="tablewrap"><table><thead><tr><th>ID</th><th>Assunto / disciplina</th><th>Rev.</th><th>Questões</th><th>Desempenho</th><th></th></tr></thead><tbody id="rows"></tbody></table></div></section>`}function norm(x){return x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')}function renderRows(){const term=$('#search').value.trim();const d=$('#discipline').value;const items=intelligentSearch(term,d);$('#baseOrder').textContent=term?'Por relevância':'Ordem oficial';$('#found').textContent=`${items.length} de 179 assuntos`;$('#rows').innerHTML=items.map(x=>{const s=stat(x.id);return `<tr><td class="id">${x.id}</td><td><button class="link strong" data-open="${x.id}">${esc(x.assunto)}</button><div class="tag">${esc(x.disciplina)}</div></td><td class="num">${fmt(s.r)}</td><td class="num">${fmt(s.q)}</td><td class="num ${color(s.p)}">${s.p===null?'—':pct(s.p)}</td><td><button class="subtle mini" data-open="${x.id}">Abrir</button></td></tr>`}).join('')||'<tr><td colspan="6" class="empty">Nenhum assunto encontrado.</td></tr>'}
function oqProtected(x){return /^oq-/.test(x?.key||'')||/^mco-(0|[1-9]\d*)-\d{3}-quiz-[0-9a-f]{32}$/.test(x?.key||'')}
function historyList(kind){const all=records.filter(x=>kind==='rev'?(x.kind==='rev'||x.kind==='quiz'):x.kind==='quiz').reverse(),total=all.length,pages=Math.max(1,Math.ceil(total/HISTORY_PAGE_SIZE)),page=Math.max(0,Math.min(historyPages[kind]||0,pages-1));historyPages[kind]=page;const rows=all.slice(page*HISTORY_PAGE_SIZE,(page+1)*HISTORY_PAGE_SIZE);const pager=pages>1?`<div class="row section compact" aria-label="Paginação do histórico"><span class="muted">${fmt(page*HISTORY_PAGE_SIZE+1)}–${fmt(Math.min((page+1)*HISTORY_PAGE_SIZE,total))} de ${fmt(total)} lançamentos · Página ${fmt(page+1)}/${fmt(pages)}</span><div class="file-actions"><button type="button" class="subtle" data-history-kind="${kind}" data-history-page="0" ${page===0?'disabled':''}>Início</button><button type="button" class="subtle" data-history-kind="${kind}" data-history-page="${page-1}" ${page===0?'disabled':''}>Anterior</button><button type="button" class="subtle" data-history-kind="${kind}" data-history-page="${page+1}" ${page===pages-1?'disabled':''}>Próxima</button><button type="button" class="subtle" data-history-kind="${kind}" data-history-page="${pages-1}" ${page===pages-1?'disabled':''}>Fim</button></div></div>`:'';return `<section class="card history"><h2>Histórico de ${kind==='rev'?'revisões':'questões'}</h2>${!rows.length?'<div class="empty">Nenhum lançamento registrado.</div>':`<div class="tablewrap"><table><thead><tr><th>Data</th><th>Assunto</th>${kind==='rev'?'<th>Modalidade</th>':''}<th>Revisões</th>${kind==='quiz'?'<th>Acertos</th><th>Erros</th>':''}<th>Ações</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${esc(x.date.split('-').reverse().join('/'))}</td><td><span class="id">${x.subject}</span><div class="tag">${esc(topic(x.subject).assunto)}</div>${mcoLink(x)!==undefined?`<div class="tag yellow">Ciclo ${Math.floor(mcoLink(x)/9)+1} · etapa ${mcoLink(x)%9+1}</div>`:''}</td>${kind==='rev'?`<td>${x.kind==='quiz'?'Ativa (questões)':'Teórica'}</td>`:''}<td>${x.r}</td>${kind==='quiz'?`<td>${x.a}</td><td>${x.e}</td>`:''}<td><div class="hist-actions">${oqProtected(x)?'<span class="tag">Bloco homologado · protegido</span>':kind==='rev'&&x.kind==='quiz'?`<button class="subtle" data-edit="${x.key}">Corrigir bateria</button><div class="tag">Exclusão em Questões</div>`:`<button class="subtle" data-edit="${x.key}">Corrigir</button><button class="subtle danger" data-delete="${x.key}">Excluir</button>`}</div></td></tr>`).join('')}</tbody></table></div>${pager}`}</section>`}
function entry(kind){const old=records.find(x=>x.key===edit&&x.kind===kind);return `<section class="card form"><form id="entry" class="stack"><div class="row"><h2>${old?'Corrigir lançamento':kind==='rev'?'Registrar revisão teórica':'Registrar bateria de questões'}</h2>${old?'<button type="button" class="subtle" id="cancel">Cancelar</button>':''}</div><div class="field"><label for="subject">Assunto</label><select id="subject" required ${old&&mcoLink(old)!==undefined?'disabled':''}>${opts()}</select>${old&&mcoLink(old)!==undefined?'<p class="compact muted">Vinculado ao ciclo: o assunto é fixo. Corrija as quantidades ou exclua a atividade.</p>':''}</div><div class="field"><label for="date">Data</label><input type="date" id="date" required value="${old?.date||today()}"></div>${kind==='rev'?`<div class="field"><label for="r">Revisões concluídas</label><input id="r" type="number" min="1" max="100000" step="1" required value="${old?.r||1}"></div><div class="notice">Cada revisão teórica concluída soma uma revisão.</div>`:`<div class="grid two"><div class="field"><label for="a">Acertos</label><input id="a" type="number" min="0" max="100000" step="1" required value="${old?.a??''}"></div><div class="field"><label for="e">Erros</label><input id="e" type="number" min="0" max="100000" step="1" required value="${old?.e??''}"></div></div><div id="preview"></div>`}<button class="primary" type="submit" ${storageOk?'':'disabled'}>${old?'Salvar correção':'Confirmar lançamento'}</button></form></section>${historyList(kind)}`}
function quizPreview(){const a=Number($('#a').value)||0,e=Number($('#e').value)||0;let q=a+e,p=q>0?100*a/q:null;$('#preview').innerHTML=`<div class="grid two"><div class="card metric"><label>Questões</label><strong>${fmt(q)}</strong></div><div class="card metric"><label>Desempenho</label><strong class="${color(p)}">${pct(p)}</strong></div></div><p class="yellow compact section">${q>0?'+1 revisão automática ao salvar':'Informe acertos e erros.'}</p>`}
function rank(title,items){return `<section class="card"><div class="row"><h2>${title}</h2><span class="tag">TOP 10</span></div>${items.length?items.map((x,i)=>`<div class="rankrow"><span class="muted num">${i+1}º</span><div><button class="link strong" data-open="${x.id}"><span class="id">${x.id}</span> ${esc(x.assunto)}</button><div class="tag">${fmt(x.s.a)}/${fmt(x.s.q)} acertos · ${esc(x.disciplina)}</div></div><strong class="num ${color(x.s.p)}">${pct(x.s.p)}</strong></div>`).join(''):'<div class="empty">Aguardando questões.</div>'}</section>`}
function perf(){let items=BASE.map(x=>({...x,s:stat(x.id)})).filter(x=>x.s.q>0);let best=items.slice().sort((a,b)=>b.s.p-a.s.p||b.s.q-a.s.q||a.id.localeCompare(b.id)).slice(0,10),worst=items.slice().sort((a,b)=>a.s.p-b.s.p||b.s.q-a.s.q||a.id.localeCompare(b.id)).slice(0,10);let ds=DISC.map(d=>[d,stats(records.filter(x=>topic(x.subject).disciplina===d))]);return metrics(stats(records))+progress(stats(records))+`<section class="card section"><h2>Por disciplina</h2>${ds.map(([d,s])=>`<div class="discipline"><div class="row"><span class="strong">${esc(d)}</span><strong class="${color(s.p)} num">${pct(s.p)}</strong></div><div class="bar"><div class="fill" style="width:${s.p||0}%;background:var(--${s.p===null?'yellow':color(s.p)})"></div><div class="marker"></div></div><div class="compact muted">${fmt(s.r)} revisões · ${fmt(s.q)} questões · ${fmt(s.a)} acertos · ${fmt(s.e)} erros</div></div>`).join('')}</section><div class="grid two section">${rank('Melhores desempenhos',best)}${rank('Piores desempenhos',worst)}</div><p class="tag section">Somente assuntos com questões. Empates: maior amostra, depois ID. Confira o número de questões antes de concluir domínio.</p>`}
function study(){const x=topic(chosen),s=stat(chosen);return `<section class="card stack"><div class="field study-search"><label for="studySearch">Pesquisar no acervo</label><input id="studySearch" type="search" placeholder="ID, disciplina, lei ou artigo" autocomplete="off" spellcheck="false" aria-describedby="studySearchStatus"><div id="studySearchStatus" class="compact muted" aria-live="polite">179 assuntos disponíveis · Ex.: 14751, CPP, CF art 144</div><div id="studyMatches" class="study-matches" hidden></div></div><div class="field"><label for="subject">Selecionar assunto</label><select id="subject">${opts()}</select></div><div><div class="id">${x.id}</div><h2>${esc(x.assunto)}</h2><div class="muted compact">${esc(x.disciplina)}</div></div><div class="grid four">${[['Revisões',fmt(s.r)],['Questões',fmt(s.q)],['Acertos',fmt(s.a)],['Desempenho',pct(s.p)]].map(([l,v])=>`<div class="metric"><label>${l}</label><strong style="font-size:23px">${v}</strong></div>`).join('')}</div><div class="file-actions">${quick('Registrar revisão','rev','primary')}${quick('Lançar questões','quiz')}</div></section><section id="studyMaterials" class="card section stack"><div class="row"><h2>Aulas e materiais</h2><span class="tag">${x.id}</span></div><form id="upload" class="stack"><div class="field"><label for="lessonTitle">Título da aula (opcional)</label><input id="lessonTitle" maxlength="200" placeholder="Nome do material"></div><div class="field"><label for="lessonFile">Arquivo</label><input id="lessonFile" type="file" required></div><button class="primary" type="submit" ${db?'':'disabled'}>Anexar ao ${x.id}</button></form><div id="lessons"></div><p class="tag">Anexar um arquivo não contabiliza revisão. Os arquivos ficam na nuvem.</p></section>`}// Pesquisa 2.0: apenas metadados da matriz oficial, sem alterar IDs ou patrimônio.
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
function showLessons(){const list=materials.filter(x=>x.subject===chosen);const el=$('#lessons');if(!el)return;el.innerHTML=list.length?list.map(x=>`<div class="lesson"><div class="strong">${esc(x.title)}</div><div class="tag">${esc(x.name)} · ${fmt(Math.ceil(x.size/1024))} KB · ${esc(x.date.split('-').reverse().join('/'))}</div><div class="file-actions">${window.MO_PDF?.isPDF(x)?`<button class="primary mini" data-read-file="${x.key}">Ler PDF</button>`:""}<button class="button mini" data-file="${x.key}">Baixar arquivo</button><button class="subtle danger mini" data-remove-file="${x.key}">Excluir</button></div></div>`).join(''):`<div class="empty">${db?'Nenhuma aula anexada.':'Armazenamento de aulas indisponível.'}</div>`}
function render(){const v=VIEWS.find(x=>x[0]===view);$('#heading').textContent=v[2];updateBack();$('#nav').innerHTML=VIEWS.map(x=>`<button data-go="${x[0]}" ${view===x[0]?'aria-current="page"':''}><span class="glyph" aria-hidden="true">${x[1]}</span>${x[2]}</button>`).join('');$('#screen').innerHTML=view==='home'?home():view==='base'?baseScreen():view==='rev'||view==='quiz'?entry(view):view==='perf'?perf():study();if(view==='base'){renderRows();$('#search').addEventListener('input',renderRows);$('#discipline').addEventListener('change',renderRows)}if(view==='quiz'){quizPreview();$('#a').addEventListener('input',quizPreview);$('#e').addEventListener('input',quizPreview)}if(view==='study'){showLessons();const search=$('#studySearch');search.addEventListener('input',renderStudyMatches);search.addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();const items=studyMatches(search.value);if(search.value.trim()&&items.length===1){go('study',items[0].id);}}});}}
// R16: histórico real de navegação, independente dos registros de estudo.
const NAV_MARK='mo-nav-v1';
let navDepth=0,navReady=false,navPending=false,overlay=null;
function validView(v){return VIEWS.some(x=>x[0]===v)}
function validNav(s){return s?.marker===NAV_MARK&&validView(s.view)&&!!topic(s.subject)&&Number.isSafeInteger(s.depth)&&s.depth>=0}
function navSnapshot(depth=navDepth,extra=null){return {marker:NAV_MARK,view,subject:chosen,edit,depth,overlay:extra,scroll:window.scrollY||0,query:view==='base'?$('#search')?.value||'':view==='study'?$('#studySearch')?.value||'':'',discipline:view==='base'?$('#discipline')?.value||'':''}}
function updateBack(){const b=$('#appBack');if(b)b.disabled=navDepth===0||navPending}
function navInit(restore=false){if(navReady)return;navReady=true;const h=window.history;if(!h)return;h.scrollRestoration='manual';const st=h.state;if(restore&&validNav(st)){navDepth=st.depth;view=st.view;chosen=st.subject;edit=records.some(r=>r.key===st.edit&&r.kind===view)?st.edit:null;}else{navDepth=0;h.replaceState(navSnapshot(0), '');}}
function saveRoute(){if(navReady&&window.history&&!overlay)window.history.replaceState(navSnapshot(),'')}
function go(v,id=chosen,entryEdit=null){if(!validView(v)||!topic(id)||navPending)return;navInit();if(view===v&&chosen===id&&edit===entryEdit){return;}saveRoute();view=v;chosen=id;edit=entryEdit;overlay=null;navDepth++;window.history?.pushState(navSnapshot(navDepth),'');notify('');render();window.scrollTo(0,0);saveRoute()}
function backInApp(){if(navDepth<=0||navPending)return;navPending=true;updateBack();window.history.back()}
function restoreRoute(st){navDepth=st.depth;view=st.view;chosen=st.subject;edit=records.some(r=>r.key===st.edit&&r.kind===view)?st.edit:null;notify('');render();if(view==='base'){if($('#search'))$('#search').value=st.query||'';if($('#discipline'))$('#discipline').value=st.discipline||'';renderRows()}else if(view==='study'&&st.query){$('#studySearch').value=st.query;renderStudyMatches()}window.scrollTo(0,Number.isFinite(st.scroll)?st.scroll:0)}
function showSettings(){if($('#settingsDialog'))return;const d=document.createElement('dialog');d.id='settingsDialog';d.className='mco-dialog settings-dialog';d.setAttribute('aria-labelledby','settingsTitle');d.innerHTML='<div class="stack"><div class="row"><h2 id="settingsTitle">Configurações</h2><button type="button" id="settingsClose" class="subtle app-icon" aria-label="Fechar configurações">×</button></div><div class="settings-meta"><span class="muted">Meta de desempenho</span><strong class="yellow">95%</strong></div><div class="settings-meta"><span class="muted">Sessão</span><strong>Acesso privado</strong></div><button type="button" class="subtle danger" id="logout">Sair da conta</button></div>';document.body.append(d);d.addEventListener('cancel',e=>{e.preventDefault();backInApp()});d.showModal()}
function closeSettings(){const d=$('#settingsDialog');if(d){d.close();d.remove()}}
function openSettings(){if(overlay||navPending)return;navInit();saveRoute();overlay={kind:'settings'};navDepth++;window.history.pushState(navSnapshot(navDepth,overlay),'');showSettings();updateBack()}
function showReader(f){return window.MO_PDF.open(f,fetchLessonBlob,downloadLesson)}
async function openReader(f){if(!f||!window.MO_PDF||navPending)return;navInit();saveRoute();overlay={kind:'pdf',key:f.key};navDepth++;window.history.pushState(navSnapshot(navDepth,overlay),'');updateBack();try{await showReader(f)}catch(e){const message=e.message||'Não foi possível abrir o PDF.';overlay=null;window.history.replaceState(navSnapshot(),'');notify(message)}}
window.addEventListener?.('popstate',ev=>{if(!navReady||$('#app')?.hidden)return;navPending=false;closeSettings();window.MO_PDF?.close?.(false);overlay=null;if(!validNav(ev.state)){navDepth=0;view='home';chosen=BASE[0].id;edit=null;render();window.history.replaceState(navSnapshot(),'');return;}restoreRoute(ev.state);const layer=ev.state.overlay;if(layer?.kind==='settings'){overlay=layer;showSettings()}else if(layer?.kind==='pdf'){const f=materials.find(x=>x.key===layer.key&&x.subject===chosen);if(f&&window.MO_PDF?.isPDF(f)){overlay=layer;showReader(f).catch(e=>notify(e.message));}}updateBack()});
document.addEventListener('mo:pdfclose',()=>{if(overlay?.kind==='pdf'&&!navPending)backInApp()});
async function openTheory(id){if(!topic(id))return;go('study',id);const list=materials.filter(f=>f.subject===id);const section=$('#studyMaterials');section?.scrollIntoView({block:'start'});if(list.length===1&&window.MO_PDF?.isPDF(list[0])){try{await openReader(list[0])}catch(e){notify(e.message||'Não foi possível abrir o PDF.');}}}

document.addEventListener('click',async ev=>{const b=ev.target.closest('button');if(!b)return;const d=b.dataset;if(b.id==='appBack'||b.id==='settingsClose'){backInApp();return}if(b.id==='settingsOpen'){openSettings();return}if(d.historyKind){const k=d.historyKind,n=Number(d.historyPage);if((k==='rev'||k==='quiz')&&view===k&&Number.isSafeInteger(n)&&n>=0&&!b.disabled){historyPages[k]=n;render();document.querySelector('.history')?.scrollIntoView({block:'start'});}return}if(b.id==='mcoOpen'){if(storageOk&&!busy&&!$('#mcoDialog'))mcoModal();return}if(b.id==='mcoCancel'){if(!busy)$('#mcoDialog')?.close();return}if(b.id==='logout'){try{await api('/api/logout',{method:'POST'});window.history.replaceState(null,'');location.reload()}catch(e){notify(e.message)}return}if(d.theory){await openTheory(d.theory);return}if(d.go){go(d.go);return}if(d.open){go('study',d.open);return}if(d.edit){const r=records.find(x=>x.key===d.edit);if(oqProtected(r)){notify('Bloco homologado protegido contra alteração direta.');return}if(r){go(r.kind,r.subject,r.key)}return}if(b.id==='cancel'){edit=null;render();saveRoute();return}if(d.delete){const old=records.find(x=>x.key===d.delete);if(!old)return;if(oqProtected(old)){notify('Bloco homologado protegido contra exclusão direta.');return}const linked=mcoLink(old)!==undefined,last=linked&&!records.some(x=>x.key!==old.key&&mcoLink(x)===mcoLink(old));if(confirm(last?'Excluir este lançamento? A etapa vinculada será reaberta; demais etapas serão preservadas.':'Excluir este lançamento? Os totais serão recalculados.')){if(await commit(mcoDelete(records,d.delete))){edit=null;render();notify(last?'Lançamento excluído. Etapa reaberta.':'Lançamento excluído.')}}return}if(d.readFile){const f=materials.find(x=>x.key===d.readFile);if(f&&window.MO_PDF){try{await openReader(f)}catch(e){notify(e.message)}}return}if(d.file){const f=materials.find(x=>x.key===d.file);if(f){try{await downloadLesson(f)}catch(e){notify(e.message)}}return}if(d.removeFile){if(confirm('Excluir este material do acervo?')){try{await api('/api/lessons/'+encodeURIComponent(d.removeFile),{method:'DELETE'});await reloadLessons();render();notify('Material excluído.')}catch(e){try{await reloadLessons();render()}catch(_){}notify(e.message||'Não foi possível excluir o material.')}}}});
document.addEventListener('change',ev=>{if(ev.target.id==='subject'){if(view==='study'){go('study',ev.target.value)}else{chosen=ev.target.value;saveRoute()}}});
document.addEventListener('submit',async ev=>{ev.preventDefault();const f=ev.target;if(f.id==='mcoEntry'){await mcoSubmit(f);return}if(f.id==='entry'){if(!f.reportValidity())return;const kind=view,subject=$('#subject').value,date=$('#date').value;if(!topic(subject)||!date)return;let r=kind==='rev'?Number($('#r').value):1,a=kind==='quiz'?Number($('#a').value):0,e=kind==='quiz'?Number($('#e').value):0;if(![r,a,e].every(n=>Number.isSafeInteger(n)&&n>=0)||r<1||(kind==='quiz'&&a+e===0)){notify('Informe valores inteiros válidos e ao menos uma questão.');return}const old=records.find(x=>x.key===edit);if(oqProtected(old)){notify('Bloco homologado protegido contra alteração direta.');return}if(old&&mcoLink(old)!==undefined&&old.subject!==subject){notify('O assunto vinculado ao ciclo não pode ser alterado.');return}const x={...(old||{}),key:old?.key||uid(),kind,subject,date,r,a,e};if(!old&&records.some(y=>y.kind===kind&&y.subject===subject&&y.date===date&&y.r===r&&y.a===a&&y.e===e)&&!confirm('Já existe um lançamento idêntico neste dia. Confirmar que esta é outra atividade?'))return;const next=old?records.map(y=>y.key===edit?x:y):[...records,x];if(await commit(next)){const was=!!old;if(!was){historyPages.rev=0;historyPages.quiz=0;}edit=null;chosen=subject;render();notify(was?'Correção salva. Totais recalculados.':kind==='quiz'?'Questões registradas e +1 revisão contabilizada.':'Revisões registradas.');}}else if(f.id==='upload'){const file=$('#lessonFile').files[0];if(!file)return;const subject=chosen,title=$('#lessonTitle').value.trim()||file.name;const button=f.querySelector('button');button.disabled=true;try{if(materials.some(x=>x.subject===subject&&x.name===file.name&&x.size===file.size)&&!confirm('Há um arquivo com mesmo nome e tamanho neste assunto. Anexar outro?'))return;const data=new FormData();data.append('key',uid());data.append('subject',subject);data.append('title',title);data.append('file',file);await api('/api/lessons',{method:'POST',body:data});await reloadLessons();render();notify('Material anexado ao '+subject+'. Nenhuma revisão contabilizada.')}catch(e){notify(e.message||'Falha ao armazenar o arquivo.')}finally{button.disabled=false}}});
async function start(){
 const login=$('#login'),message=$('#loginMessage'),app=$('#app');storageOk=false;
 if(!window.MO_CONFIG?.url||!window.MO_CONFIG?.publishableKey||!window.supabase){message.textContent='Configure a URL e a chave publicável em config.js. Verifique a conexão com a internet.';return;}
 try{client=window.MO_SESSION_CLIENT||(window.MO_SESSION_CLIENT=window.supabase.createClient(window.MO_CONFIG.url,window.MO_CONFIG.publishableKey,{auth:{detectSessionInUrl:false}}));}catch(e){message.textContent='Configuração inválida.';return;}
 async function enter(){try{user=requireOK(await client.auth.getUser()).user;if(!user)return;const allowed=requireOK(await client.from('mo_owner').select('user_id').eq('user_id',user.id).maybeSingle());if(!allowed){await client.auth.signOut();throw Error('Conta não autorizada.');}
  login.hidden=true;app.hidden=false;if(!await read())return;try{await reloadLessons()}catch(e){notify(e.message)}navInit(true);render();saveRoute();
 }catch(e){login.hidden=false;app.hidden=true;message.textContent=e.message;}}
 $('#loginForm').addEventListener('submit',async e=>{e.preventDefault();e.stopPropagation();const button=$('#loginSubmit');button.disabled=true;message.textContent='';try{requireOK(await client.auth.signInWithPassword({email:$('#email').value,password:$('#password').value}));$('#password').value='';await enter();}catch(err){message.textContent=err.message;}finally{button.disabled=false;}});
 const session=await client.auth.getSession();if(session.data?.session)await enter();else message.textContent='Entre com a conta privada autorizada.';
}
start();
