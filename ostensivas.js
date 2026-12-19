'use strict';
(()=>{
const BASE=window.MO_BASE||[],TOPIC=new Map(BASE.map(x=>[x.id,x]));
const client=supabase.createClient(window.MO_CONFIG.url,window.MO_CONFIG.publishableKey);
const $=s=>document.querySelector(s),root=$('#oq');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const txt=s=>esc(s).replace(/\n/g,'<br>');
const L='ABCDE',LIMIT=20,BLOCK=10,META=0.95,NBAT=10;
const ok_=r=>{if(r.error)throw Error(r.error.message);return r.data};
const uuid=()=>crypto.randomUUID();
const today=()=>new Date().toLocaleDateString('sv-SE');
const batOf=n=>Math.ceil(n/BLOCK);
// ---------- Bayes ----------
const P_OK=[0.93,0.05,0.20],P_CONF=[[0.05,0.25,0.70],[0,0.20,0.80],[0.60,0.35,0.05]],P_COMO=[[0.70,0.20,0.10,0],[0.55,0.15,0.30,0],[0,0.30,0.20,0.50]];
const CONF=['chute','duvida','certeza'],COMO=['sabia','eliminei','reconheci','chutei'],PRIOR=[0.55,0.15,0.30],FORGET=0.02;
const lik=(s,ok,c,h)=>(ok?P_OK[s]:1-P_OK[s])*P_CONF[s][c]*Math.max(P_COMO[s][h],1e-3);
function bayes(post,ok,c,h,gap){
 const f=1-Math.pow(1-FORGET,Math.max(gap,0));let [k,fa,g]=post;g+=k*f;k*=1-f;
 let w=[k*lik(0,ok,c,h),fa*lik(1,ok,c,h),g*lik(2,ok,c,h)];const z=w.reduce((a,b)=>a+b,0)||1e-12;w=w.map(x=>x/z);
 return ok?[w[0]+w[2]*0.15,w[1],w[2]*0.85]:[w[0]+w[1]*0.70+w[2]*0.35,w[1]*0.30,w[2]*0.65]}
// Posição ao marcar -> [confiança, método]. Uma pergunta só, sem combinações contraditórias.
const POS=[[2,0],[1,2],[1,1],[0,3]];
const PEG=['numero','autoridade','palavra','excecao'];
function diagnose(ok,pos,cmdOk,hit,cause,why){
 if(ok)return(pos===0&&hit==='todas')?'Domínio':'Acerto frágil';
 if(!cmdOk||cause==='comando')return'Desatenção';
 if(why==='mistura')return'Confusão entre dispositivos';
 if(pos===0)return'Falso conhecimento';
 if(pos===3)return'Lacuna';
 if(PEG.includes(cause))return'Troca de termo (pegadinha)';
 return'Lacuna'}
window.__oq={bayes,diagnose};
const PRIO=['Falso conhecimento','Confusão entre dispositivos','Troca de termo (pegadinha)','Lacuna','Desatenção'];
const ACOES={
 'Falso conhecimento':'Prioridade máxima. Abra o artigo, copie o trecho exato e escreva em 1 frase a diferença entre ele e a alternativa que você marcou. Refaça amanhã.',
 'Confusão entre dispositivos':'Monte uma tabela de 2 colunas com os dois artigos (o que você marcou x o correto), só com o que muda. Refaça amanhã.',
 'Troca de termo (pegadinha)':'Grife no artigo o número, o prazo, a autoridade ou a palavra que foi trocada e refaça a questão agora.',
 'Lacuna':'Releia o dispositivo, escreva a regra em 1 frase sem olhar e refaça hoje e amanhã.',
 'Desatenção':'Antes das alternativas, sublinhe o comando (EXCETO, INCORRETA, NÃO) e leia as alternativas com ele em mente.',
 'Acerto frágil':'Você acertou sem dominar. Explique por que cada alternativa errada está errada; a questão volta no reforço.'};
const ORD=d=>{const i=PRIO.indexOf(d);return i<0?PRIO.length:i};
const opt=(n,v,t)=>`<label class='oq-opt'><input type='radio' name='${n}' value='${v}'> ${t}</label>`;
// ---------- estado ----------
let uid=null,D={},C=null,R=[],B=null,RT={},RTQ=[];
const draftKey=()=>'oq_draft_'+uid;
const setBack=fn=>{const b=$('#back');if(b)b.onclick=fn};
const toPainel=()=>{location.href='index.html'};
async function boot(){
 const {data}=await client.auth.getSession();
 if(!data.session)return login();
 uid=data.session.user.id;await home()}
function head(sub,right=''){return `<div class='oq-head'><div style='display:flex;gap:12px;align-items:flex-start'><button id='back' class='button' type='button' aria-label='Voltar' style='min-width:44px;font-size:20px;line-height:1'>←</button><div><div class='eyebrow'>Método Ostensivo · BASE 179</div><h1>Questões Ostensivas</h1><p class='viewlabel'>${sub}</p></div></div><div class='file-actions'>${right}<a class='button' href='index.html' style='text-decoration:none;display:inline-flex;align-items:center'>Painel</a></div></div>`}
function login(msg=''){root.innerHTML=head('Acesso privado')+`<form id='lf' class='card stack' style='max-width:420px'><label for='em' class='muted'>E-mail</label><input id='em' type='email' autocomplete='username' required><label for='pw' class='muted'>Senha</label><input id='pw' type='password' autocomplete='current-password' required><button class='primary' type='submit'>Entrar</button><p class='oq-msg'>${esc(msg)}</p></form>`;
 setBack(toPainel);
 $('#lf').onsubmit=async e=>{e.preventDefault();const r=await client.auth.signInWithPassword({email:$('#em').value,password:$('#pw').value});if(r.error)return login('Não foi possível entrar.');boot()}}
// ---------- tentativas, bateria e próximo tipo ----------
async function allAttempts(){
 const out=[];
 for(let from=0;;from+=1000){
  const r=ok_(await client.from('mo_attempts').select('subject,question_id,block_id,ok,created_at').order('created_at',{ascending:false}).range(from,from+999));
  out.push(...r);if(r.length<1000)break}
 return out}
function combos(subject){
 const m=new Map();
 D.qs.filter(q=>q.banco==='principal'&&q.subject===subject).forEach(q=>{const b=batOf(q.n);m.set(b+'|'+q.tipo,{b,t:q.tipo})});
 return [...m.values()].sort((x,y)=>x.b-y.b||x.t.localeCompare(y.t))}
function nextCombo(subject){
 const cs=combos(subject);if(!cs.length)return null;
 const qm=new Map(D.qs.map(q=>[q.id,q]));
 const first=new Map();
 D.att.forEach(a=>first.set(a.question_id,a.block_id));
 const mine=D.att.filter(a=>{const q=qm.get(a.question_id);return a.subject===subject&&q&&q.banco==='principal'});
 if(!mine.length)return cs[0];
 const lastBlock=mine[0].block_id,inBlock=mine.filter(a=>a.block_id===lastBlock);
 let pool=inBlock.filter(a=>first.get(a.question_id)===lastBlock);
 if(!pool.length)pool=inBlock;
 const cnt=new Map();
 pool.forEach(a=>{const q=qm.get(a.question_id),k=batOf(q.n)+'|'+q.tipo;cnt.set(k,(cnt.get(k)||0)+1)});
 const top=[...cnt.entries()].sort((x,y)=>y[1]-x[1])[0][0];
 const i=cs.findIndex(c=>c.b+'|'+c.t===top);
 return cs[(i+1)%cs.length]}
// ---------- home ----------
async function home(){
 root.innerHTML=head('Carregando…');setBack(toPainel);
 try{
  const [qs,rec,ref,st,nec,att]=await Promise.all([
   client.from('mo_questions').select('id,subject,tipo,n,banco,tag').order('subject').order('tipo').order('n'),
   client.from('mo_recuperacao').select('*'),client.from('mo_reforco_pendente').select('*'),
   client.from('mo_state').select('records').maybeSingle(),client.from('mo_reforco_necessidade').select('*'),allAttempts()]);
  D={qs:ok_(qs),rec:ok_(rec),ref:ok_(ref),records:(ok_(st)||{}).records||[],nec:ok_(nec),att}
 }catch(e){root.innerHTML=head('')+`<div class='notice'>${esc(e.message)}</div>`;setBack(toPainel);return}
 const recP=D.rec.filter(r=>r.pendente),refP=D.nec.reduce((s,x)=>s+x.necessidades,0),refQ=D.ref.length;
 D.recP=recP;D.refP=refP;
 const lockRec=recP.length>=LIMIT,lockRef=refP>=LIMIT&&refQ>0,locked=lockRec||lockRef;
 const draft=JSON.parse(localStorage.getItem(draftKey())||'null');
 const bank=(t,n,desc)=>`<section class='card'><div class='eyebrow'>${t}</div><div class='oq-count ${n>=LIMIT?'red':n>=15?'yellow':''}'>${n}<span class='muted' style='font-size:16px'> / ${LIMIT}</span></div><div class='oq-bar ${n>=LIMIT?'red':''}'><i style='width:${Math.min(100,100*n/LIMIT)}%'></i></div><p class='compact muted'>${desc}</p></section>`;
 let h=head('Bancos, blocos e meta de acerto')+(draft?`<div class='notice'>Há um bloco em andamento (${draft.results.length}/${draft.qids.length}). <button class='primary' id='resume'>Continuar bloco</button></div>`:'');
 h+=`<div class='oq-grid'>${bank('Banco Recuperação',recP.length,'Questões que você errou e ainda precisam ser refeitas. Saem após acertos em 2 dias diferentes.')}${bank('Banco Reforço',refP,`Acertos com dúvida e pegadinhas vulneráveis a treinar com questões novas. Questões disponíveis agora: ${refQ}.`)}</div>`;
 if(locked){h+=`<div class='oq-alert'><b>Ação obrigatória.</b> ${lockRec?'O Banco Recuperação':'O Banco Reforço'} chegou a ${LIMIT}. Faça o bloco abaixo para liberar novos blocos.<div class='file-actions'><button class='primary' id='mand'>Fazer bloco obrigatório</button></div></div>`}
 else{
  const subs=[...new Set(D.qs.filter(q=>q.banco==='principal').map(q=>q.subject))];
  h+=`<section class='card stack'><h2>Novo bloco</h2>${subs.length?`<div class='field'><label for='ss'>Assunto</label><select id='ss'>${subs.map(s=>`<option value='${s}'>${s} — ${esc(TOPIC.get(s)?.assunto||'')}</option>`).join('')}</select></div><div class='field'><label for='bb'>Bateria</label><select id='bb'></select></div><div class='field'><label for='tt'>Tipo (a sequência é A, B, C; depois, a próxima bateria)</label><select id='tt'></select></div><button class='primary' id='go'>Iniciar bloco de até ${BLOCK} questões</button>`:'<p class="muted">Nenhuma questão cadastrada.</p>'}</section>`}
 h+=insights();root.innerHTML=h;setBack(toPainel);
 if($('#resume'))$('#resume').onclick=()=>resume(draft);
 if($('#mand'))$('#mand').onclick=()=>startMandatory(lockRec?'rec':'ref');
 if($('#ss')){
  const fillTipo=()=>{const s=$('#ss').value,b=+$('#bb').value,nx=nextCombo(s);
   const ts=[...new Set(combos(s).filter(c=>c.b===b).map(c=>c.t))];
   const pick=nx&&nx.b===b?nx.t:ts[0];
   $('#tt').innerHTML=ts.map(t=>`<option value='${t}'${t===pick?' selected':''}>Tipo ${t}${nx&&nx.b===b&&t===nx.t?' (próximo)':''}</option>`).join('')};
  const fillBat=()=>{const s=$('#ss').value,nx=nextCombo(s);
   const bs=[...new Set(combos(s).map(c=>c.b))];
   $('#bb').innerHTML=bs.map(b=>`<option value='${b}'${nx&&b===nx.b?' selected':''}>Bateria ${b}${nx&&b===nx.b?' (próxima)':''}</option>`).join('');
   fillTipo()};
  $('#ss').onchange=fillBat;$('#bb').onchange=fillTipo;fillBat();
  $('#go').onclick=()=>startNormal($('#ss').value,+$('#bb').value,$('#tt').value)}}
function insights(){
 const bySub=new Map();
 D.att.forEach(a=>{
  let s=bySub.get(a.subject);if(!s)bySub.set(a.subject,s={a:0,n:0,bl:new Map()});
  s.n++;if(a.ok)s.a++;
  let b=s.bl.get(a.block_id);if(!b)s.bl.set(a.block_id,b={a:0,n:0,t:a.created_at});
  b.n++;if(a.ok)b.a++;if(a.created_at>b.t)b.t=a.created_at});
 const rows=[...bySub].map(([id,s])=>{
  const bl=[...s.bl.values()].sort((x,y)=>x.t<y.t?1:-1),last=bl.slice(0,NBAT);
  const rn=last.reduce((q,b)=>q+b.n,0),ra=last.reduce((q,b)=>q+b.a,0);
  return{id,bruto:s.a/s.n,nb:bl.length,real:bl.length>=NBAT&&rn?ra/rn:null}});
 rows.sort((x,y)=>((x.real===null)-(y.real===null))||((x.real??0)-(y.real??0))||x.id.localeCompare(y.id));
 const pct=v=>(100*v).toFixed(0)+'%',cls=v=>v>=META?'green':'red';
 let h=`<section class='card'><h2>Meta de ${100*META}% por assunto</h2><p class='compact muted'>Bruto: todas as questões já respondidas. Real: últimas ${NBAT} baterias do assunto, que só aparece quando o assunto tem ${NBAT} baterias.</p>`;
 h+=rows.length?rows.map(x=>`<div class='discipline'><div class='row'><span class='id'>${x.id}</span><span class='compact muted'>${Math.min(x.nb,NBAT)}/${NBAT} baterias</span></div><div class='strong'>${esc(TOPIC.get(x.id)?.assunto||'')}</div><div class='row'><span>Bruto <b class='num ${cls(x.bruto)}'>${pct(x.bruto)}</b></span><span>Real <b class='num ${x.real===null?'':cls(x.real)}'>${x.real===null?'—':pct(x.real)}</b></span></div></div>`).join(''):'<p class="muted section">Sem dados ainda.</p>';
 return h+'</section>'}
// ---------- montagem do bloco ----------
async function fetchQs(ids){const qs=ok_(await client.from('mo_questions').select('*').in('id',ids));const m=new Map(qs.map(q=>[q.id,q]));return ids.map(i=>m.get(i)).filter(Boolean)}
async function priors(ids){
 const rows=ok_(await client.from('mo_attempts').select('question_id,p_k,p_f,p_g,created_at').in('question_id',ids).order('created_at',{ascending:false}));
 const m=new Map();rows.forEach(r=>{if(!m.has(r.question_id))m.set(r.question_id,{p:[r.p_k,r.p_f,r.p_g],at:r.created_at})});return m}
async function startNormal(subject,bat,tipo){
 const pend=D.rec.filter(r=>r.pendente);
 const sameSub=pend.filter(r=>r.subject===subject),others=pend.filter(r=>r.subject!==subject);
 const ids=[...sameSub,...others].slice(0,4).map(r=>r.question_id);
 D.ref.filter(r=>r.subject===subject).slice(0,3).forEach(r=>{if(!ids.includes(r.question_id))ids.push(r.question_id)});
 const cand=D.qs.filter(q=>q.banco==='principal'&&q.subject===subject&&q.tipo===tipo&&batOf(q.n)===bat&&!ids.includes(q.id));
 const last=new Map();D.att.filter(a=>a.subject===subject).forEach(a=>{if(!last.has(a.question_id))last.set(a.question_id,a.created_at)});
 cand.sort((a,b)=>{const la=last.get(a.id),lb=last.get(b.id);if(!la&&!lb)return a.n-b.n;if(!la)return-1;if(!lb)return 1;return la<lb?-1:1});
 ids.push(...cand.slice(0,BLOCK-ids.length).map(q=>q.id));
 if(!ids.length)return alert('Sem questões disponíveis.');
 begin(ids,'normal')}
function startMandatory(which){
 const rows=which==='rec'?D.rec.filter(r=>r.pendente).map(r=>r.question_id):D.ref.map(r=>r.question_id);
 begin(rows.slice(0,LIMIT),'obrigatorio-'+which)}
async function begin(ids,kind){
 const [qs,pri]=await Promise.all([fetchQs(ids),priors(ids)]);
 B={id:uuid(),kind,qs,pri,started:Date.now()};R=[];RT={};save();next()}
async function resume(d){
 const [qs,pri]=await Promise.all([fetchQs(d.qids),priors(d.qids)]);
 B={id:d.blockId,kind:d.kind,qs,pri,started:d.started};R=d.results;RT={};next()}
function save(){localStorage.setItem(draftKey(),JSON.stringify({blockId:B.id,kind:B.kind,qids:B.qs.map(q=>q.id),results:R,started:B.started}))}
// ---------- fluxo da questão ----------
const cmdOf=s=>/INCORRET|EXCETO|\bN[ÃA]O\b/.test(s)?'inc':'cor';
function next(){
 const i=R.length;if(i>=B.qs.length)return counter();
 const q=B.qs[i];C={m:null,r:[],t0:Date.now(),done:false};
 let h=head(`Bloco · questão ${i+1} de ${B.qs.length}`)+`<section class='card'><div class='eyebrow'>${q.subject} · Bateria ${batOf(q.n)} · Tipo ${q.tipo} · Questão ${q.n}</div><div style='line-height:1.6;margin:10px 0 14px'>${txt(q.stem)}</div>`;
 q.alts.forEach((a,j)=>{h+=`<div class='oq-alt' id='a${j}'><button class='oq-mark' data-m='${j}'>${L[j]}</button><div class='oq-txt' data-m='${j}'>${esc(a)}</div><button class='oq-cut subtle' data-r='${j}'>✂ riscar</button></div>`});
 h+=`<div id='pre'><fieldset class='oq-fs'><legend>1. Qual era a sua posição ao marcar?</legend>${opt('pos',0,'Sei o dispositivo (lembro o artigo ou a regra)')}${opt('pos',1,'Lembro a ideia, mas não o detalhe')}${opt('pos',2,'Fui eliminando até sobrar uma')}${opt('pos',3,'Não sei, apostei')}</fieldset><fieldset class='oq-fs'><legend>2. O que o comando pede?</legend>${opt('cmd','cor','Marcar a CORRETA')}${opt('cmd','inc','Marcar a INCORRETA, EXCETO ou NÃO')}</fieldset><button class='primary' id='resp' style='margin-top:16px'>Responder</button><div class='oq-msg' id='msg'></div></div><div id='post'></div></section>`;
 root.innerHTML=h;setBack(home);
 root.querySelectorAll('[data-m]').forEach(e=>e.onclick=()=>mk(+e.dataset.m));
 root.querySelectorAll('[data-r]').forEach(e=>e.onclick=()=>rs(+e.dataset.r));
 $('#resp').onclick=resp}
function upd(){B.qs[R.length].alts.forEach((a,j)=>{const e=$('#a'+j);e.classList.toggle('sel',C.m===j);e.classList.toggle('struck',C.r.includes(j))})}
function mk(j){if(C.done||C.r.includes(j))return;C.m=C.m===j?null:j;upd()}
function rs(j){if(C.done)return;const p=C.r.indexOf(j);if(p>=0)C.r.splice(p,1);else{C.r.push(j);if(C.m===j)C.m=null}upd()}
const val=n=>{const e=document.querySelector(`input[name=${n}]:checked`);return e?e.value:null};
function resp(){
 const q=B.qs[R.length];const pos=val('pos'),cmd=val('cmd');
 if(C.m===null||pos===null||cmd===null){$('#msg').textContent='Marque uma alternativa e responda às 2 perguntas.';return}
 const [conf,como]=POS[+pos];
 Object.assign(C,{done:true,pos:+pos,conf,como,cmd,secs:Math.min(86400,Math.round((Date.now()-C.t0)/1000)),ok:C.m===q.gab});C.cmdOk=cmd===cmdOf(q.stem);
 $('#pre').querySelectorAll('input,button').forEach(x=>x.disabled=true);
 q.alts.forEach((a,j)=>{const e=$('#a'+j);if(j===q.gab)e.classList.add('ok');else if(j===C.m)e.classList.add('bad')});
 let h=`<div class='oq-com'><b>Gabarito: ${L[q.gab]}.</b> ${txt(q.comment)}</div><div class='oq-an'>`;
 if(C.ok)h+=`<b>Análise do acerto</b><fieldset class='oq-fs'><legend>Você saberia dizer por que cada alternativa errada está errada?</legend>${opt('ac','todas','Sim, todas')}${opt('ac','algumas','Só algumas')}${opt('ac','nao','Não, acertei por eliminação ou associação')}</fieldset>`;
 else{h+=`<b>Análise do erro</b><fieldset class='oq-fs'><legend>A. Compare a alternativa ${L[C.m]} (a que você marcou) com a correta. A diferença está em:</legend>${opt('causa','numero','Número ou prazo')}${opt('causa','autoridade','Quem decide (autoridade ou órgão)')}${opt('causa','palavra','Uma palavra trocada (apenas, todos, privativamente...)')}${opt('causa','excecao','Uma exceção ou condição que eu ignorei')}${opt('causa','regra','Eu não sabia essa regra')}${opt('causa','comando','Li errado o comando')}</fieldset><fieldset class='oq-fs'><legend>B. Por que a alternativa ${L[C.m]} pareceu certa?</legend>${opt('why','redacao','Lembrava a redação da lei, mas com uma palavra trocada')}${opt('why','mistura','Misturei com outro artigo ou outra lei')}${opt('why','logica','Achei lógica pelo senso comum')}${opt('why','nada','Não havia nada melhor')}</fieldset>`}
 h+=`<div class='oq-msg' id='msg2'></div><button class='primary' id='adv' style='margin-top:12px'>${R.length+1<B.qs.length?'Avançar':'Concluir bloco'}</button></div>`;
 $('#post').innerHTML=h;$('#adv').onclick=advance;$('#post').scrollIntoView({behavior:'smooth'})}
function advance(){
 const q=B.qs[R.length],m=$('#msg2');
 if(C.ok){C.hit=val('ac');if(!C.hit){m.textContent='Responda se você saberia explicar as alternativas erradas.';return}}
 else{C.cause=val('causa');C.why=val('why');
  if(!C.cause||!C.why){m.textContent='Responda as duas perguntas da análise.';return}}
 const pr=B.pri.get(q.id),prior=pr?pr.p:PRIOR,gap=pr?Math.max(0,Math.round((Date.now()-new Date(pr.at))/864e5)):0;
 const como=(C.ok&&C.hit!=='todas'&&C.como===0)?2:C.como;
 const diag=diagnose(C.ok,C.pos,C.cmdOk,C.hit,C.cause,C.why),post=bayes(prior,C.ok,C.conf,como,gap);
 R.push({question_id:q.id,subject:q.subject,tag:q.tag,art:q.art,n:q.n,ok:C.ok,chosen:C.m,conf:CONF[C.conf],how:COMO[C.como],cmd_ok:C.cmdOk,cause:C.ok?null:C.cause,why:C.ok?null:C.why,hit_how:C.ok?C.hit:null,belief:null,rule:null,struck:C.r.map(x=>L[x]).sort().join(''),secs:C.secs,diag,p_k:post[0],p_f:post[1],p_g:post[2]});
 save();next()}
// ---------- contra-ataque, reteste e homologação ----------
const altTxt=(q,j)=>`${L[j]}) ${esc(q.alts[j])}`;
function counter(){
 const ac=R.filter(r=>r.ok).length,cnt={},tags={},bySub={};
 R.forEach(r=>{cnt[r.diag]=(cnt[r.diag]||0)+1;if(r.ok&&r.diag==='Acerto frágil'&&r.tag)tags[r.tag]=(tags[r.tag]||0)+1;const s=bySub[r.subject]||(bySub[r.subject]={a:0,e:0});r.ok?s.a++:s.e++});
 const qm=new Map(B.qs.map(q=>[q.id,q]));
 const ent=R.filter(r=>!r.ok).sort((a,b)=>ORD(a.diag)-ORD(b.diag));
 const plan=PRIO.filter(d=>cnt[d]).map(d=>`<li><b>${esc(d)}</b> ×${cnt[d]}: ${esc(ACOES[d])}</li>`).join('')+(cnt['Acerto frágil']?`<li><b>Acerto frágil</b> ×${cnt['Acerto frágil']}: ${esc(ACOES['Acerto frágil'])}</li>`:'');
 const planHtml=plan?`<ol>${plan}${ent.length?'<li>Amanhã: as questões erradas voltam sozinhas pela recuperação. Acerte em 2 dias diferentes para liberá-las.</li>':''}</ol>`:'<p class="muted">Sem erros nem acertos frágeis neste bloco. Siga para o próximo bloco.</p>';
 const cards=ent.map(r=>{const q=qm.get(r.question_id),rt=RT[r.question_id];
  return `<div class='discipline'><div class='row'><span class='id'>Questão ${r.n}</span><span class='tag'>${esc(r.diag)}</span></div><div class='compact' style='margin:8px 0'>${txt(q.stem)}</div><div class='compact'><b class='red'>Você marcou:</b> ${altTxt(q,r.chosen)}</div><div class='compact'><b class='green'>Gabarito:</b> ${altTxt(q,q.gab)}</div><div class='oq-com'>${txt(q.comment)}</div><p class='compact'><b>O que fazer:</b> ${esc(ACOES[r.diag]||ACOES['Lacuna'])}</p>${rt?`<p class='compact ${rt.ok?'green':'red'}'>Reteste agora: ${rt.ok?'acertou':'errou de novo'}.</p>`:''}</div>`}).join('');
 const h=head('Contra-ataque dos erros')+`<section class='card'><div class='eyebrow'>Resultado do bloco</div><p><b>${ac}/${R.length}</b> acertos · tempo médio ${Math.round(R.reduce((s,r)=>s+r.secs,0)/R.length)}s</p>${ent.length?`<button class='primary' id='rt'>Refazer os ${ent.length} erro(s) agora</button><p class='compact muted'>Reteste sem pontuação: não grava tentativa nem libera a questão da recuperação.</p>`:''}<h3 class='section'>O que fazer agora</h3>${planHtml}<h3 class='section'>Erros do bloco (${ent.length})</h3>${cards||'<p class="muted">Nenhum.</p>'}<h3 class='section'>Perfil dos erros</h3><div class='tablewrap'><table><thead><tr><th>Diagnóstico</th><th>Qtd</th></tr></thead><tbody>${Object.entries(cnt).map(([k,v])=>`<tr><td>${esc(k)}</td><td class='num'>${v}</td></tr>`).join('')}</tbody></table></div><h3 class='section'>Alvos do Banco Reforço (acertos com dúvida)</h3>${Object.keys(tags).length?Object.entries(tags).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<span class='tag'>${esc(k)} ×${v}</span> `).join(''):'<p class="muted">Sem alvos.</p>'}<h3 class='section'>Resultado que segue para o motor principal</h3><div class='tablewrap'><table><thead><tr><th>Assunto</th><th>Questões</th><th>Acertos</th><th>Erros</th><th>Revisão</th></tr></thead><tbody>${Object.entries(bySub).map(([k,v])=>`<tr><td><span class='id'>${k}</span></td><td class='num'>${v.a+v.e}</td><td class='num green'>${v.a}</td><td class='num red'>${v.e}</td><td class='num'>+1</td></tr>`).join('')}</tbody></table></div><p class='compact muted'>Só quantidade, acertos, erros e a revisão da bateria somam no desempenho. Confiança, causa e diagnóstico ficam aqui.</p><button class='primary' id='hom' style='margin-top:14px'>Finalizar e homologar</button><div class='oq-msg' id='hm'></div></section>`;
 root.innerHTML=h;setBack(home);$('#hom').onclick=homologar;
 if($('#rt'))$('#rt').onclick=()=>{RTQ=ent.map(r=>r.question_id).reverse();runRetry(0)};
 window.scrollTo(0,0)}
function runRetry(i){
 if(i>=RTQ.length)return counter();
 const q=B.qs.find(x=>x.id===RTQ[i]);let done=false;
 let h=head(`Reteste · ${i+1} de ${RTQ.length}`)+`<section class='card'><div class='eyebrow'>${q.subject} · Questão ${q.n} · reteste sem pontuação</div><div style='line-height:1.6;margin:10px 0 14px'>${txt(q.stem)}</div>`;
 q.alts.forEach((a,j)=>{h+=`<div class='oq-alt' id='r${j}'><button class='oq-mark' data-p='${j}'>${L[j]}</button><div class='oq-txt' data-p='${j}'>${esc(a)}</div></div>`});
 h+=`<div id='rpost'></div></section>`;
 root.innerHTML=h;setBack(counter);
 root.querySelectorAll('[data-p]').forEach(e=>e.onclick=()=>{
  if(done)return;done=true;const p=+e.dataset.p,ok=p===q.gab;RT[q.id]={ok};
  q.alts.forEach((a,j)=>{const el=$('#r'+j);if(j===q.gab)el.classList.add('ok');else if(j===p)el.classList.add('bad')});
  $('#rpost').innerHTML=`<div class='oq-com'><b>${ok?'Acertou':'Errou de novo'}. Gabarito: ${L[q.gab]}.</b> ${txt(q.comment)}</div><button class='primary' id='rnext'>${i+1<RTQ.length?'Próxima':'Voltar ao contra-ataque'}</button>`;
  $('#rnext').onclick=()=>runRetry(i+1);$('#rpost').scrollIntoView({behavior:'smooth'})})}
async function homologar(){
 const b=$('#hom'),m=$('#hm');b.disabled=true;m.textContent='Gravando…';
 try{
  const payload=R.map(r=>({question_id:r.question_id,chosen:r.chosen,conf:r.conf,how:r.how,cmd_ok:r.cmd_ok,cause:r.cause,why:r.why,hit_how:r.hit_how,belief:r.belief,rule:r.rule,struck:r.struck,secs:r.secs,diag:r.diag,p_k:r.p_k,p_f:r.p_f,p_g:r.p_g}));
  ok_(await client.rpc('mo_homologar_bloco',{p_block:B.id,p_attempts:payload,p_date:today()}));
  localStorage.removeItem(draftKey());
  m.className='oq-msg oq-ok';m.textContent='Bloco homologado: tentativas gravadas e resultado somado ao desempenho.';
  b.textContent='Voltar';b.disabled=false;b.onclick=()=>home()
 }catch(e){b.disabled=false;m.className='oq-msg';m.textContent='Não foi possível homologar: '+e.message+(/duplicate|unique/i.test(e.message)?' (este bloco já foi homologado).':'. O bloco continua salvo; tente novamente.')}}
boot().catch(e=>{root.innerHTML=head('')+`<div class='notice'>${esc(e.message)}</div>`;setBack(toPainel)});
})();
