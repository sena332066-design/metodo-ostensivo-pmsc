'use strict';
(()=>{
const BASE=window.MO_BASE||[],TOPIC=new Map(BASE.map(x=>[x.id,x]));
const client=window.MO_SESSION_CLIENT||(window.MO_SESSION_CLIENT=window.supabase.createClient(window.MO_CONFIG.url,window.MO_CONFIG.publishableKey,{auth:{detectSessionInUrl:false}}));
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
 const sum=post.reduce((a,b)=>a+b,0);
 if(post.length!==3||post.some(x=>!Number.isFinite(x)||x<0)||!Number.isFinite(sum)||sum<=0||!Number.isFinite(gap)||!Number.isInteger(c)||c<0||c>2||!Number.isInteger(h)||h<0||h>3)throw Error('Parâmetros bayesianos inválidos.');
 const f=1-Math.pow(1-FORGET,Math.max(gap,0));let [k,fa,g]=post.map(x=>x/sum);g+=k*f;k*=1-f;
 let w=[k*lik(0,ok,c,h),fa*lik(1,ok,c,h),g*lik(2,ok,c,h)];const z=w.reduce((a,b)=>a+b,0);
 // Evidência impossível no modelo: não inventar posterior; manter a previsão normalizada.
 if(!(z>0)||!Number.isFinite(z))return [k,fa,g];
 w=w.map(x=>x/z);
 return ok?[w[0]+w[2]*0.15,w[1],w[2]*0.85]:[w[0]+w[1]*0.70+w[2]*0.35,w[1]*0.30,w[2]*0.65];
}
// Posição ao marcar -> [confiança, método]. Uma pergunta só, sem combinações contraditórias.
const TAC=window.MO_TAC;
const NC=window.MO_NC;if(!NC)throw Error('Núcleo Cognitivo indisponível. Atualize a página.');
const MIC=window.MO_MIC; if(!MIC)throw Error('Motor cognitivo indisponível. Atualize a página.');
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
const PRIO=['Falso conhecimento','Confusão entre dispositivos','Troca de termo (pegadinha)','Lacuna','Desatenção','Pressa','Chute'];
const ACOES={'Pressa':'Confira o comando e a opção marcada antes de enviar.','Chute':'Recupere o conceito e teste com questão inédita.',
 'Falso conhecimento':'Prioridade máxima. Abra o artigo, copie o trecho exato e escreva em 1 frase a diferença entre ele e a alternativa que você marcou. A questão volta pela recuperação.',
 'Confusão entre dispositivos':'Monte uma tabela de 2 colunas com os dois artigos (o que você marcou x o correto), só com o que muda. A questão volta pela recuperação.',
 'Troca de termo (pegadinha)':'Grife no artigo o número, o prazo, a autoridade ou a palavra que foi trocada. A questão volta pela recuperação.',
 'Lacuna':'Releia o dispositivo e escreva a regra em 1 frase sem olhar. A questão volta pela recuperação.',
 'Desatenção':'Antes das alternativas, sublinhe o comando (EXCETO, INCORRETA, NÃO) e leia as alternativas com ele em mente.',
 'Acerto frágil':'O acerto ainda não comprova domínio. Explique por que cada alternativa errada está errada; a questão volta no reforço.'};
const ORD=d=>{const i=PRIO.indexOf(d);return i<0?PRIO.length:i};
const opt=(n,v,t)=>`<label class='oq-opt'><input type='radio' name='${n}' value='${v}'> ${t}</label>`;
// ---------- estado ----------
let uid=null,D={},C=null,R=[],B=null;
const draftKey=()=>'oq_draft_'+uid;
const setBack=fn=>{const b=$('#back');if(b)b.onclick=fn};
const toPainel=()=>{location.href='index.html'};
async function boot(){
 const {data}=await client.auth.getSession();
 if(!data.session)return login();
 uid=data.session.user.id;await home()}
function head(sub,right=''){return `<div class='oq-head oq-head-r53'><h1>Questões Ostensivas</h1><p class='viewlabel'>${sub}</p><div class='file-actions'><button id='back' class='button oq-back-r53' type='button' aria-label='Voltar'>←</button>${right}<a class='button' href='index.html' style='text-decoration:none;display:inline-flex;align-items:center'>Painel</a></div></div>`}
function login(msg=''){root.innerHTML=head('Acesso privado')+`<form id='lf' class='card stack' style='max-width:420px'><label for='em' class='muted'>E-mail</label><input id='em' type='email' autocomplete='username' required><label for='pw' class='muted'>Senha</label><input id='pw' type='password' autocomplete='current-password' required><button class='primary' type='submit'>Entrar</button><p class='oq-msg'>${esc(msg)}</p></form>`;
 setBack(toPainel);
 $('#lf').onsubmit=async e=>{e.preventDefault();const r=await client.auth.signInWithPassword({email:$('#em').value,password:$('#pw').value});if(r.error)return login('Não foi possível entrar.');boot()}}
// ---------- tentativas, bateria e próximo tipo ----------
async function allPages(makeQuery,key){
 const out=[],seen=new Set();let expected=null;
 for(;;){
  const first=expected===null;
  const result=await makeQuery(first?{count:'exact'}:{}).range(out.length,out.length+499);
  if(result.error)throw Error(result.error.message||'Falha de leitura.');
  const rows=result.data;
  if(!Array.isArray(rows))throw Error('Resposta de paginação inválida.');
  if(first){expected=result.count;if(!Number.isSafeInteger(expected)||expected<0)throw Error('Total indisponível. Recarregue os dados.');}
  for(const row of rows){const k=key(row);if(seen.has(k))throw Error('Dados mudaram durante a leitura. Recarregue.');seen.add(k);out.push(row);}
  if(out.length===expected)return out;
  if(out.length>expected||rows.length===0)throw Error('Total divergente durante a leitura. Recarregue.');
 }
}
async function allAttempts(){return allPages(o=>client.from('mo_attempts').select('subject,question_id,block_id,ok,created_at,diag,tag,p_k,retest,belief',o).order('created_at',{ascending:false}).order('block_id',{ascending:false}).order('question_id',{ascending:false}).order('retest',{ascending:false}),r=>r.block_id+'|'+r.question_id+'|'+r.retest)}
function combos(subject){
 const m=new Map();
 D.qs.filter(q=>q.banco==='principal'&&q.subject===subject).forEach(q=>{const b=batOf(q.n);m.set(b+'|'+q.tipo,{b,t:q.tipo})});
 return [...m.values()].sort((x,y)=>x.b-y.b||x.t.localeCompare(y.t))}
function nextCombo(subject){
 const cs=combos(subject);if(!cs.length)return null;
 const qm=new Map(D.qs.map(q=>[q.id,q]));
 const first=new Map();
 D.att.forEach(a=>first.set(a.question_id,a.block_id));
 const mine=D.att.filter(a=>{const q=qm.get(a.question_id);return !a.retest&&a.subject===subject&&q&&q.banco==='principal'});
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
   allPages(o=>client.from('mo_questions').select('id,subject,tipo,n,banco,tag,curriculum',o).order('subject').order('tipo').order('n').order('id'),r=>r.id),
   allPages(o=>client.from('mo_recuperacao').select('*',o).order('question_id'),r=>r.question_id),allPages(o=>client.from('mo_reforco_pendente').select('*',o).order('question_id'),r=>r.question_id),
   client.from('mo_state').select('records').maybeSingle(),allPages(o=>client.from('mo_reforco_necessidade').select('*',o).order('subject').order('tag'),r=>JSON.stringify([r.subject,r.tag])),allAttempts()]);
  const activeQs=qs.filter(q=>q.subject!=='#008'||q.curriculum==='verbos-v1'),activeIds=new Set(activeQs.map(q=>q.id));
  D={qs:activeQs,rec:rec.filter(x=>x.subject!=='#008'||activeIds.has(x.question_id)),ref:ref.filter(x=>x.subject!=='#008'||activeIds.has(x.question_id)),records:(ok_(st)||{}).records||[],nec:nec.filter(x=>x.subject!=='#008'||activeQs.some(q=>q.subject==='#008')),att:att.filter(a=>a.subject!=='#008'||activeIds.has(a.question_id)),legacyCount:att.filter(a=>a.subject==='#008'&&!activeIds.has(a.question_id)).length}
 }catch(e){root.innerHTML=head('')+`<div class='notice'>${esc(e.message)}</div>`;setBack(toPainel);return}
 const recP=D.rec.filter(r=>r.pendente),refP=D.nec.reduce((s,x)=>s+x.necessidades,0),refQ=D.ref.length;
 D.recP=recP;D.refP=refP;D.st=stats();
 const lockRec=recP.length>=LIMIT,lockRef=refP>=LIMIT&&refQ>0,locked=lockRec||lockRef;
 const draft=JSON.parse(localStorage.getItem(draftKey())||'null');
 const bank=(t,n,desc)=>`<section class='card'><div class='eyebrow'>${t}</div><div class='oq-count ${n>=LIMIT?'red':n>=15?'yellow':''}'>${n}<span class='muted' style='font-size:16px'> / ${LIMIT}</span></div><div class='oq-bar ${n>=LIMIT?'red':''}'><i style='width:${Math.min(100,100*n/LIMIT)}%'></i></div><p class='compact muted'>${desc}</p></section>`;
 let h=head('Bancos, blocos e meta de acerto')+(D.legacyCount?`<p class='compact muted'>${D.legacyCount} respostas do currículo anterior do #008 preservadas no patrimônio, fora dos bancos vigentes.</p>`:'')+(draft?`<div class='notice'>Há um bloco em andamento (${draft.results.length}/${draft.qids.length}). <button class='primary' id='resume'>Continuar bloco</button></div>`:'')+alerts(D.st);
 h+=`<div class='oq-grid'>${bank('Banco Recuperação',recP.length,'Questões que você errou. Saem quando você acerta com certeza (p ≥ 95%). Com 20, o bloco obrigatório libera na hora.')}${bank('Banco Reforço',refP,`Acertos com dúvida e pegadinhas vulneráveis, treinados com questões novas. A partir de 20, o bloco obrigatório é liberado quando houver questões inéditas disponíveis. Questões disponíveis agora: ${refQ}.`)}</div>`;
 if(refP>=LIMIT&&refQ===0){h+=`<div class='notice' id='ref-waiting' role='status'><b>Reforço aguardando questões inéditas.</b> Há ${refP} necessidades registradas e nenhuma questão disponível. Isso não bloqueia novos blocos nem cria revisões. ${lockRec?'A recuperação obrigatória permanece ativa.':'Continue seu ritmo normal.'}</div>`}
 if(locked){h+=`<div class='oq-alert'><b>Resolva agora.</b> ${lockRec?'O Banco Recuperação':'O Banco Reforço'} chegou a ${LIMIT}. Faça o bloco obrigatório; os blocos novos ficam bloqueados até lá.<div class='file-actions'><button class='primary' id='mand'>Fazer bloco obrigatório</button></div></div>`}
 else{
  const subs=[...new Set(D.qs.filter(q=>q.banco==='principal').map(q=>q.subject))];
  h+=`<section class='card stack'><h2>Novo bloco</h2>${subs.length?`<div class='field'><label for='ss'>Assunto</label><select id='ss'>${subs.map(s=>`<option value='${s}'>${s} — ${esc(TOPIC.get(s)?.assunto||'')}</option>`).join('')}</select></div><div class='field'><label for='bb'>Bateria</label><select id='bb'></select></div><div class='field'><label for='tt'>Tipo (a sequência é A, B, C; depois, a próxima bateria)</label><select id='tt'></select></div><button class='primary' id='go'>Iniciar bloco de até ${BLOCK} questões</button>`:'<p class="muted">Nenhuma questão cadastrada.</p>'}</section>`}
 const cog=MIC.aggregate(D.att);h+=`<section class='card' data-mo-fold='oq-cognitive' data-mo-fold-default='closed'><h2>Inteligência cognitiva</h2><p class='compact muted'>MIC V2: ${cog.n} respostas iniciais investigadas · ${cog.r.a}/${cog.r.n} acertos em contra-ataques V2. Histórico anterior preservado.</p><p class='compact'>Transferência observada (item diferente, mesmo tema): 1–2 dias ${cog.delayed.a1}/${cog.delayed.d1}; ≥3 dias ${cog.delayed.a3}/${cog.delayed.d3}.</p><p class='compact muted'>Agenda D+1/D+3 e D+7 seletivo disponível no <a href='mapa.html?v=nc023&amp;modulo=memoria'>Núcleo Cognitivo</a> para as questões catalogadas nos IDs #005, #006, #007, #008 e #023. Os resultados acima são observações retrospectivas, não retestes programados. A estimativa bayesiana legada é heurística e não comprova domínio.</p></section>`;h+=insights(D.st);root.innerHTML=h;setBack(toPainel);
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
// ---------- estatísticas, alertas e gráficos ----------
function stats(){
 const pri=new Set(D.qs.filter(q=>q.banco==='principal').map(q=>q.id)),qm=new Map(D.qs.map(q=>[q.id,q]));
 const seen=new Set(),last=new Map(),S=new Map(),BL=new Map(),errQ=new Map(),dg={},tg={},fk={};
 const cut=Date.now()-30*864e5;let e30=0,fr30=0;
 [...D.att].reverse().forEach(a=>{
  if(a.retest){// contra-ataque: entra só no percentual da bateria
   const s0=S.get(a.subject),b0=s0&&s0.bl.get(a.block_id),g0=BL.get(a.block_id);
   if(b0){b0.n++;if(a.ok)b0.a++}
   if(g0){g0.n++;if(a.ok)g0.a++}
   return}
  const isP=pri.has(a.question_id),f=isP&&!seen.has(a.question_id),recent=new Date(a.created_at).getTime()>=cut;
  seen.add(a.question_id);last.set(a.question_id,a);
  let s=S.get(a.subject);if(!s)S.set(a.subject,s={fa:0,fn:0,ra:0,rn:0,bl:new Map()});
  if(f){s.fn++;if(a.ok)s.fa++;let b=s.bl.get(a.block_id);if(!b)s.bl.set(a.block_id,b={a:0,n:0,t:a.created_at,id:a.block_id});b.n++;if(a.ok)b.a++;if(a.created_at>b.t)b.t=a.created_at}
  else if(isP){s.rn++;if(a.ok)s.ra++}
  let g=BL.get(a.block_id);if(!g)BL.set(a.block_id,g={a:0,n:0,t:a.created_at,id:a.block_id});g.n++;if(a.ok)g.a++;if(a.created_at>g.t)g.t=a.created_at;
  if(!a.ok){errQ.set(a.question_id,(errQ.get(a.question_id)||0)+1);if(a.tag)tg[a.tag]=(tg[a.tag]||0)+1;if(a.diag==='Falso conhecimento'&&a.tag)fk[a.tag]=(fk[a.tag]||0)+1;if(recent&&a.diag){dg[MIC.label(a)]=(dg[MIC.label(a)]||0)+1;e30++}}
  else if(recent&&a.diag==='Acerto frágil')fr30++});
 const dom={},tot={};
 D.qs.forEach(q=>{if(q.banco==='principal')tot[q.subject]=(tot[q.subject]||0)+1});
 last.forEach(a=>{if(pri.has(a.question_id)&&a.ok&&a.p_k>=META&&a.diag==='Domínio')dom[a.subject]=(dom[a.subject]||0)+1});
 const acc=l=>{const n=l.reduce((q,b)=>q+b.n,0);return n?l.reduce((q,b)=>q+b.a,0)/n:null};
 const rows=[...S].map(([id,s])=>{
  const bl=[...s.bl.values()].sort((x,y)=>y.t.localeCompare(x.t)||x.id.localeCompare(y.id)),l3=bl.slice(0,3),p3=bl.slice(3,6);
  const tr=(l3.length===3&&p3.length===3)?acc(l3)-acc(p3):null;
  return{id,first:s.fn?s.fa/s.fn:null,nb:bl.length,real:bl.length>=NBAT?acc(bl.slice(0,NBAT)):null,rec:s.rn?s.ra/s.rn:null,tr,dom:dom[id]||0,tot:tot[id]||0}});
 rows.sort((x,y)=>((x.real===null)-(y.real===null))||((x.real??0)-(y.real??0))||x.id.localeCompare(y.id));
 return{rows,BL,errQ,dg,tg,fk,e30,fr30,qm}}
function alerts(st){
 const A=[],pc=v=>(100*v).toFixed(0)+'%';
 Object.entries(st.fk).filter(x=>x[1]>=3).sort((a,b)=>b[1]-a[1]).slice(0,2).forEach(([k,v])=>A.push(['r',`Falso conhecimento recorrente no tema ${esc(k)} (${v} erros). Estude a fonte antes do próximo bloco.`]));
 const sg=[...st.errQ].filter(([id,n])=>n>=3&&st.qm.has(id)).sort((a,b)=>b[1]-a[1]).slice(0,3);
 if(sg.length)A.push(['r',`Você insiste em errar: ${sg.map(([id,n])=>{const q=st.qm.get(id);return `${q.subject} nº ${q.n} (${n}×)`}).join(', ')}. Leia o artigo antes de refazer.`]);
 st.rows.forEach(r=>{if(r.real!==null&&r.real<META){const down=r.tr!==null&&r.tr<=-0.03;A.push([down?'r':'y',`Assunto ${r.id} em ${pc(r.real)} nas últimas ${NBAT} baterias, abaixo da meta${down?' e em queda':''}.`])}});
 if(st.fr30>=5)A.push(['y',`${st.fr30} acertos frágeis nos últimos 30 dias. Eles alimentam o Banco Reforço.`]);
 if(st.e30>=8&&((st.dg['Desatenção']||0)+(st.dg['Confundi o comando (correta, incorreta, exceto)']||0)+(st.dg['Interpretei mal o enunciado ou uma assertiva']||0))/st.e30>0.25)A.push(['y',`Desatenção em ${pc(st.dg['Desatenção']/st.e30)} dos erros recentes. Sublinhe o comando antes de ler as alternativas.`]);
 return A.map(([c,t])=>`<div class='oq-alert${c==='y'?' warn':''}'>${t}</div>`).join('')}
function lineChart(st){
 const pts=[...st.BL.values()].sort((x,y)=>x.t.localeCompare(y.t)||x.id.localeCompare(y.id)).slice(-20);
 if(pts.length<2)return `<p class='compact muted'>O gráfico aparece a partir de 2 blocos.</p>`;
 const X=i=>30+i*(280/(pts.length-1)),Y=p=>10+(1-p)*90;
 const poly=pts.map((b,i)=>X(i).toFixed(1)+','+Y(b.a/b.n).toFixed(1)).join(' ');
 const dots=pts.map((b,i)=>`<circle cx='${X(i).toFixed(1)}' cy='${Y(b.a/b.n).toFixed(1)}' r='3.5' fill='${b.a/b.n>=META?'#2ecc71':'#ff4d4f'}'/>`).join('');
 return `<svg class='oq-chart' viewBox='0 0 320 120' role='img' aria-label='Acerto por bloco'><line x1='30' x2='310' y1='${Y(META)}' y2='${Y(META)}' stroke='#ffc400' stroke-dasharray='4 3'/><text x='2' y='${Y(META)+3}' fill='#ffc400' font-size='9'>95%</text><text x='2' y='103' fill='#8f8f99' font-size='9'>0%</text><polyline points='${poly}' fill='none' stroke='#8f8f99' stroke-width='1.5'/>${dots}<text x='30' y='117' fill='#8f8f99' font-size='9'>${pts.length} blocos, do mais antigo ao mais recente</text></svg>`}
const bars=o=>{const e=Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,6);if(!e.length)return `<p class='compact muted'>Sem erros no período.</p>`;const m=e[0][1];return e.map(([k,v])=>`<div class='oq-hb'><span>${esc(k)}</span><div class='oq-bar red'><i style='width:${100*v/m}%'></i></div><b class='num'>${v}</b></div>`).join('')};
function insights(st){
 const pct=v=>v===null?'—':(100*v).toFixed(0)+'%',cls=v=>v===null?'':v>=META?'green':'red';
 const tr=t=>t===null?'—':t>=0.03?`<span class='green'>▲</span>`:t<=-0.03?`<span class='red'>▼</span>`:'▬';
 let h=`<section class='card' data-mo-fold='oq-chart'><h2>Acerto por bloco</h2><p class='compact muted'>Últimos 20 blocos. A linha tracejada é a meta de ${100*META}%.</p>${lineChart(st)}</section><section class='card'><h2>Erros por diagnóstico</h2><p class='compact muted'>Últimos 30 dias.</p>${bars(st.dg)}</section>`;
 h+=`<section class='card'><h2>Meta de ${100*META}% por assunto</h2><p class='compact muted'>1ª resposta: só a primeira vez que você responde cada questão do banco principal. Real: últimas ${NBAT} baterias, só aparece com ${NBAT} baterias. Repetições principais: acerto ao refazer questões. Estimadas: última resposta correta com probabilidade heurística ≥ ${100*META}%.</p>`;
 h+=st.rows.length?st.rows.map(x=>`<div class='discipline'><div class='row'><span class='id'>${x.id}</span><span class='compact muted'>${Math.min(x.nb,NBAT)}/${NBAT} baterias</span></div><div class='strong'>${esc(TOPIC.get(x.id)?.assunto||'')}</div><a class='button' href='index.html?aula=${encodeURIComponent(x.id)}'>Ler aula</a><div class='oq-stats'><span>1ª resposta<b class='num ${cls(x.first)}'>${pct(x.first)}</b></span><span>Real<b class='num ${cls(x.real)}'>${pct(x.real)}</b></span><span>Repetições<b class='num'>${pct(x.rec)}</b></span><span>Tendência<b class='num'>${tr(x.tr)}</b></span><span>Estimadas<b class='num'>${x.dom}/${x.tot}</b></span></div></div>`).join(''):`<p class='muted section'>Sem dados ainda.</p>`;
 return h+'</section>'}
// ---------- montagem do bloco ----------
async function fetchQs(ids){const qs=ok_(await client.from('mo_questions').select('*').in('id',[...new Set(ids)]));const m=new Map(qs.filter(q=>q.subject!=='#008'||q.curriculum==='verbos-v1').map(q=>[q.id,q]));if(ids.some(i=>!m.has(i)))throw Error('Bloco incompleto. Nenhum lançamento efetuado.');return ids.map(i=>m.get(i))}
async function priors(ids){
 const rows=await allPages(o=>client.from('mo_attempts').select('question_id,block_id,p_k,p_f,p_g,created_at',o).eq('retest',false).in('question_id',[...new Set(ids)]).order('created_at',{ascending:false}).order('block_id',{ascending:false}).order('question_id'),r=>r.block_id+'|'+r.question_id);
 const m=new Map();rows.forEach(r=>{if(!m.has(r.question_id))m.set(r.question_id,{p:[r.p_k,r.p_f,r.p_g],at:r.created_at})});return m}
async function startNormal(subject,bat,tipo){
 const cand=D.qs.filter(q=>q.banco==='principal'&&q.subject===subject&&q.tipo===tipo&&batOf(q.n)===bat);
 const last=new Map();D.att.filter(a=>a.subject===subject&&!a.retest).forEach(a=>{if(!last.has(a.question_id))last.set(a.question_id,a.created_at)});
 cand.sort((a,b)=>{const la=last.get(a.id),lb=last.get(b.id);if(!la&&!lb)return a.n-b.n;if(!la)return-1;if(!lb)return 1;return la<lb?-1:1});
 const ids=cand.slice(0,BLOCK).map(q=>q.id);
 if(!ids.length)return alert('Sem questões disponíveis.');
 begin(ids,'normal')}
function startMandatory(which){
 const rows=which==='rec'?D.rec.filter(r=>r.pendente).map(r=>r.question_id):D.ref.map(r=>r.question_id);
 begin(rows.slice(0,LIMIT),'obrigatorio-'+which)}
let loadingBlock=false;
async function begin(ids,kind){if(loadingBlock)return;loadingBlock=true;try{
 if(new Set(ids).size!==ids.length)throw Error('Questões principais duplicadas.');
 const [qs,pri]=await Promise.all([fetchQs(ids),priors(ids)]);
 B={id:uuid(),kind,qs,pri,started:Date.now(),rtStart:null};R=[];save();next();
 }catch(e){alert(e.message||'Falha ao carregar bloco.')}finally{loadingBlock=false}}
async function resume(d){if(loadingBlock)return;loadingBlock=true;try{
 const split=d.rtStart==null?d.qids.length:d.rtStart, first=d.qids.slice(0,split), rt=d.qids.slice(split);
 if(new Set(first).size!==first.length||new Set(rt).size!==rt.length||rt.some(id=>!first.includes(id)))throw Error('Rascunho inconsistente.');
 const [qs,pri]=await Promise.all([fetchQs(d.qids),priors(d.qids)]);
 B={id:d.blockId,kind:d.kind,qs,pri,started:d.started,rtStart:d.rtStart==null?null:d.rtStart};R=d.results;next(d.pending||null);
 }catch(e){alert(e.message||'Falha ao retomar bloco. Rascunho preservado.')}finally{loadingBlock=false}}
function save(pending=null){localStorage.setItem(draftKey(),JSON.stringify({blockId:B.id,kind:B.kind,qids:B.qs.map(q=>q.id),results:R,started:B.started,rtStart:B.rtStart,pending}))}
// ---------- fluxo da questão ----------
// MIC V2: confiança e método independentes, antes do resultado.
const preFields=()=>`<fieldset class='oq-fs mic-compact'><legend>1. Confiança na resposta</legend><div class='mic-choice-grid'>${MIC.confidence.map((t,i)=>opt('micconf',i+1,t)).join('')}</div></fieldset><fieldset class='oq-fs mic-compact'><legend>2. Estratégia utilizada</legend><div class='mic-choice-grid'>${Object.entries(MIC.method).map(([v,t])=>opt('micmethod',v,t)).join('')}</div></fieldset>`;
const markField=(name,title,values)=>`<fieldset class='oq-fs mic-mark'><legend>${esc(title)}</legend>${Object.entries(values).map(([k,v])=>opt(name,esc(k),esc(v))).join('')}</fieldset>`;
const val=n=>{const e=document.querySelector(`input[name=${n}]:checked`);return e?e.value:null};
const renderAlternative=(a,j)=>`<div class='oq-alt${String(a).length>85?' oq-alt-long':''}' id='a${j}'><button type='button' class='oq-mark' data-m='${j}' aria-label='Marcar alternativa ${L[j]}' aria-pressed='false'>${L[j]}</button><div class='oq-txt' data-m='${j}'>${esc(a)}</div><button type='button' class='oq-cut subtle' data-r='${j}' aria-label='Riscar alternativa ${L[j]}' aria-pressed='false' title='Riscar alternativa ${L[j]}'><span class='oq-cut-icon' aria-hidden='true'>✂</span><span class='oq-cut-label' aria-hidden='true'>Riscar</span></button></div>`;
const questionMeta=q=>q.banco==='reforco'?`${q.subject} · Reforço · Tipo ${q.tipo} · Questão ${q.n} · Cód. ${q.subject}-${q.tipo}-${q.n}`:B.kind==='obrigatorio-rec'?`${q.subject} · Recuperação · Tipo ${q.tipo} · Questão ${q.n} · Cód. ${q.subject}-${q.tipo}-${q.n}`:`${q.subject} · Bateria ${batOf(q.n)} · Tipo ${q.tipo} · Questão ${q.n}`;
function next(pending=null){
 const i=R.length;if(i>=B.qs.length)return finish();
 const q=B.qs[i];
 if(B.rtStart!=null&&i>=B.rtStart)return nextRetest(i,q);
 C={m:null,r:[],t0:Date.now(),done:false,trace:NC.start()};
 let h=head(`Bloco · questão ${i+1} de ${B.rtStart!=null?B.rtStart:B.qs.length}`)+`<section class='card'><div class='eyebrow'>${esc(questionMeta(q))}</div><div style='line-height:1.6;margin:10px 0 14px'>${txt(q.stem)}</div>`;
 q.alts.forEach((a,j)=>{h+=renderAlternative(a,j)});
 h+=`<div id='pre'>${preFields()}<button class='primary' id='resp' style='margin-top:16px'>Responder</button><div class='oq-msg' id='msg'></div></div><div id='feedback'></div><div id='post'></div></section>`;
 root.innerHTML=h;setBack(home);
 root.querySelectorAll('[data-m]').forEach(e=>e.onclick=()=>mk(+e.dataset.m));
 root.querySelectorAll('[data-r]').forEach(e=>e.onclick=()=>rs(+e.dataset.r));
 $('#resp').onclick=resp;
 if(pending?.qid===q.id&&pending.index===i){const x=pending.c;if(pending.fp!==NC.fingerprint(q)||!x||!Number.isInteger(x.m)||x.m<0||x.m>=q.alts.length||!Number.isInteger(x.c)||x.c<1||x.c>5||!Object.hasOwn(MIC.method,x.method)||!Array.isArray(x.r)||!NC.snapshot(x.trace,q))throw Error('Resposta pendente incompatível; rascunho preservado.');C={...x,done:true,saved:false,stage:null,ok:x.m===q.gab};upd();renderPrimaryReview(q)}}
function upd(){B.qs[R.length].alts.forEach((a,j)=>{const e=$('#a'+j),struck=C.r.includes(j),mark=e.querySelector('.oq-mark'),cut=e.querySelector('.oq-cut');e.classList.toggle('sel',C.m===j);e.classList.toggle('struck',struck);mark.setAttribute('aria-pressed',String(C.m===j));cut.setAttribute('aria-pressed',String(struck));const label=(struck?'Restaurar':'Riscar')+' alternativa '+L[j];cut.setAttribute('aria-label',label);cut.title=label;cut.querySelector('.oq-cut-icon').textContent=struck?'↶':'✂';cut.querySelector('.oq-cut-label').textContent=struck?'Desfazer':'Riscar'})}
function mk(j){if(C.done||C.r.includes(j))return;C.m=C.m===j?null:j;NC.mark(C.trace,C.m);upd()}
function rs(j){if(C.done)return;const p=C.r.indexOf(j);if(p>=0){C.r.splice(p,1);NC.strike(C.trace,j,false)}else{C.r.push(j);NC.strike(C.trace,j,true);if(C.m===j){C.m=null;NC.mark(C.trace,null)}}upd()}
function capture(){
 const c=Number(val('micconf')),m=val('micmethod');
 if(C.m===null||c<1||c>5||!m){$('#msg').textContent='Marque uma alternativa e registre confiança e estratégia.';return false}
 const l=MIC.legacy(c,m);Object.assign(C,{done:true,c,method:m,conf:l.conf,como:l.como,secs:Math.min(86400,Math.round((Date.now()-C.t0)/1000))});return true}
function resp(){
 const q=B.qs[R.length];if(C.done||!capture())return;
 C.ok=C.m===q.gab;
 // Persistir a escolha original antes de revelar a solução, sem homologar nem contar tentativa.
 try{save({qid:q.id,index:R.length,fp:NC.fingerprint(q),c:C})}catch(e){C.done=false;$('#msg').textContent='Não foi possível salvar sua resposta. Tente novamente.';return}
 renderPrimaryReview(q)}
function primaryChoices(ok,labels){
 if(ok)return markField('micprimary','Como você acertou?',labels);
 const common=['esqueci','parcial','confusao','crenca','aplicacao','leitura','incerto'],first=Object.fromEntries(common.map(k=>[k,labels[k]])),rest=Object.fromEntries(Object.entries(labels).filter(([k])=>!common.includes(k)));
 return markField('micprimary','Qual foi a causa principal?',first)+`<details class='mic-details' id='micmore'><summary>Outras causas possíveis</summary>${markField('micprimary','Outros motivos — escolha apenas um',rest)}</details>`
}
function renderPrimaryReview(q){
 $('#pre').querySelectorAll('input,button').forEach(x=>x.disabled=true);$('#pre').hidden=true;
 q.alts.forEach((a,j)=>{const el=$('#a'+j);el.classList.remove('sel');if(j===q.gab)el.classList.add('ok');else if(j===C.m)el.classList.add('bad');el.querySelectorAll('button').forEach(b=>b.disabled=true)});
 $('#feedback').innerHTML=primaryFeedback(q,C.ok,C.m);
 const choices=C.ok?MIC.hits:MIC.errors,labels=Object.fromEntries(Object.entries(choices).map(([k,v])=>[k,v[0]]));
 const hint=C.ok?(C.c<=2||['rnd','int'].includes(C.method)?'Você acertou, mas declarou pouca confiança ou uma estratégia incerta. Identifique o que faltava.':'Você acertou. Distinga lembrança, aplicação e eliminação fundamentada.'):(C.c>=4?'Você errou com confiança alta. Investigue se havia uma crença equivocada, falha de aplicação ou de execução.':'Você errou. Identifique a principal dificuldade, sem presumir desconhecimento.');
 let h=`<div class='oq-an mic-panel'><b>${C.ok?'Acerto — qualidade do raciocínio':'Erro — investigação da causa'}</b><p class='compact muted'>${hint} Após ler a resolução acima, marque o que melhor descreve seu raciocínio original.</p>${primaryChoices(C.ok,labels)}`;
 if(!C.ok)h+=`<details class='mic-details' id='micsecondarywrap'><summary>Outra causa que contribuiu (opcional)</summary>${markField('micsecondary','Marque uma causa complementar',{none:'Nenhuma',...Object.fromEntries(Object.entries(labels).filter(([k])=>k!=='incerto'))})}</details>`;
 h+=`<details class='mic-details' id='micfollow'><summary>Detalhar a causa (opcional)</summary><div id='micfollowbody'></div></details><details class='mic-details'><summary>Detalhar o conteúdo e as alternativas (opcional)</summary>${markField('micdetail','Qual detalhe gerou dificuldade?',MIC.details(TOPIC.get(q.subject)?.disciplina||''))}<fieldset class='oq-fs mic-mark'><legend>Quais outras alternativas geraram dúvida?</legend>${L.split('').map((l,j)=>j===C.m?'':`<label class='oq-opt'><input type='checkbox' name='micalt' value='${l}'> ${l}</label>`).join('')}</fieldset></details><div class='oq-msg' id='msg2'></div><button class='primary' id='adv'>Registrar investigação e continuar</button></div>`;
 if(C.trace.sw>0)h=h.replace("<div class='oq-msg' id='msg2'>",`<details class='mic-details'><summary>Você mudou de alternativa (opcional)</summary>${markField('micbehavior','O que motivou a mudança?',NC.behaviorOptions)}</details><div class='oq-msg' id='msg2'>`);
 $('#post').innerHTML=h;$('#adv').onclick=advance;
 $('#post').querySelectorAll('input[name=micprimary]').forEach(el=>el.onchange=()=>{
  const p=val('micprimary');if(!p)return;
  const f=MIC.followup(C.ok,p);$('#micfollowbody').innerHTML=markField('micfollowchoice',f.title,f.options);
  // Aprofundamento voluntário; não abrir automaticamente.
  const more=$('#micmore');if(more){const selected=more.querySelector('input[name=micprimary]:checked');more.querySelector('summary').textContent=selected?'Outra causa: '+labels[p]:'Outras causas possíveis'}
  if(!C.ok){const wrap=$('#micsecondarywrap');wrap.querySelectorAll('input').forEach(o=>{o.disabled=p==='incerto'||o.value===p;if(o.disabled)o.checked=false});if(p==='incerto')wrap.open=false}
 });
 $('#feedback').scrollIntoView({behavior:'smooth',block:'start'})}
function primaryFeedback(q,ok,chosen){return `<section class='oq-result ${ok?'oq-result-ok':'oq-result-bad'}' aria-label='Resultado da questão' role='status'><div class='oq-result-title'>${ok?'✓ Você acertou':'✗ Você errou'}</div><div class='oq-result-choices'><p><b>Sua resposta:</b> ${L[chosen]}) ${esc(q.alts[chosen])}</p><p><b>Gabarito:</b> ${L[q.gab]}) ${esc(q.alts[q.gab])}</p></div><h3>Resolução comentada</h3><div class='oq-result-comment'>${txt(q.comment||'Comentário não disponível para esta questão.')}</div></section>`}
function advance(){
 if(C.saved||C.stage==='tac')return;
 const q=B.qs[R.length],m=$('#msg2'),p=val('micprimary'),s0=val('micsecondary'),s=s0==='none'?null:s0,d=val('micdetail'),k=val('micfollowchoice'),alts=Array.from(document.querySelectorAll('input[name=micalt]:checked')).map(x=>x.value).sort().join('');
 if(!p){m.textContent='Escolha uma resposta; se não souber, use a opção de causa indeterminada.';return}
 if(s&&(s===p||s==='incerto'||p==='incerto')){m.textContent='Escolha uma causa complementar diferente ou nenhuma.';return}
 if(k&&!Object.hasOwn(MIC.followup(C.ok,p).options,k)){m.textContent='Marque uma opção válida.';return}
 const cmd=p==='comando'||s==='comando'?false:null;
 const v=MIC.classify(C.ok,C.c,C.method,p,s,d,alts,cmd);
 const pr=B.pri.get(q.id),prior=pr?pr.p:PRIOR,gap=pr?Math.max(0,Math.round((Date.now()-new Date(pr.at))/864e5)):0;
 // Mesmos parâmetros históricos (heurística não calibrada); não promover acerto frágil a domínio.
 const post=bayes(prior,C.ok,C.conf,C.como,gap);
 if(C.ok&&!v.strong&&post[0]>=.95){const excess=post[0]-.949;post[0]=.949;post[2]+=excess}
 const t=C.trace.sw>0?val('micbehavior'):null;
 if(t&&!Object.hasOwn(NC.behaviorOptions,t)){m.textContent='Marque uma opção válida.';return}
 const belief=MIC.encode({v:2,f:'p',c:C.c,m:C.method,p,s:s||null,d:d||null,a:alts,cmd,k:k||null,e:1,b:NC.snapshot(C.trace,q),t:t||null,pf:1});
 const r={question_id:q.id,subject:q.subject,tag:q.tag,art:q.art,n:q.n,ok:C.ok,chosen:C.m,conf:CONF[C.conf],how:COMO[C.como],cmd_ok:cmd!==false,cause:v.cause,why:v.why,hit_how:v.hit,belief,rule:null,struck:C.r.map(x=>L[x]).sort().join(''),secs:C.secs,diag:v.diag,p_k:post[0],p_f:post[1],p_g:post[2]};
 const item=TAC?.eligible(r,R,D.att||[],B.rtStart??B.qs.length);
 if(item){
  C.stage='tac';$('#post').innerHTML=`<div class='oq-an mic-panel tac-panel'><div class='eyebrow'>TAC · AFERIÇÃO COMPLEMENTAR</div><b>Contraste rápido · TAC</b><p class='compact muted'>Verifica recuperação após a correção. Opcional, sem pontuação regular ou XP.</p><p class='tac-stem'>${esc(item.stem)}</p><fieldset class='oq-fs mic-mark'><legend>Marque uma alternativa</legend>${item.alts.map((x,j)=>opt('tacanswer',j,esc(x))).join('')}</fieldset><div id='tacmsg' class='oq-msg' aria-live='polite'></div><button class='primary' id='tacconfirm'>Confirmar aferição</button><button class='subtle' id='tacskip'>Pular aferição</button></div>`;
  const commit=choice=>{const m=$('#tacmsg');try{completePrimary(q,TAC.attach(r,item,choice),v,s,m)}catch(e){m.textContent=e.message||'Não foi possível registrar. Tente novamente.'}};
  $('#tacconfirm').onclick=()=>{const a=val('tacanswer');if(a===null){$('#tacmsg').textContent='Marque uma alternativa ou pule a aferição.';return}commit(Number(a))};$('#tacskip').onclick=()=>commit(null);
  $('#post').scrollIntoView({behavior:'smooth'});return;
 }
 completePrimary(q,r,v,s,m)
}
function completePrimary(q,r,v,s,m){
 if(C.saved)return;
  // Finaliza a resposta e a investigação no rascunho; limpa a pendência sem duplicar a resposta.
 R.push(r);try{save()}catch(e){R.pop();m.textContent='Não foi possível salvar o rascunho. Tente novamente.';return}C.saved=true;
 $('#post').innerHTML=`${(()=>{const t=TAC?.result(r);return t&&t.chosen!==null?`<div class='oq-an mic-panel tac-panel'><b>TAC pós-correção: ${t.ok?'acerto observado':'erro na aferição complementar'}</b><p>Resposta correta: ${esc(t.item.alts[t.item.gab])}.</p><p>${esc(t.item.comment)}</p><p class='compact muted'>Fundamento: ${esc(t.item.art)}. Não comprova retenção nem causa psicológica.</p></div>`:''})()}<div class='oq-an mic-panel'><b>${esc(v.label)}</b>${MIC.followLabel(r)?`<p class='compact muted'>Detalhe marcado: ${esc(MIC.followLabel(r))}</p>`:''}<p>${esc(v.action)}</p>${s?`<p class='compact muted'>Também: ${esc(MIC.errors[s][0])}. ${esc(MIC.errors[s][4])}</p>`:''}${(()=>{const t=NC.triangulate(r,window.MO_NC_CATALOG||{});return t?.events.length?`<p class='compact muted'>Evidências observadas: ${esc(t.events.join(' · '))}. ${t.notes.map(esc).join(' ')}</p>`:''})()}<p class='compact muted'>Diagnóstico declarado, não comprovação de domínio ou causa clínica.</p><button class='primary' id='adv'>Avançar</button></div>`;$('#adv').onclick=()=>next();$('#post').scrollIntoView({behavior:'smooth'})}
// ---------- contra-ataque: refaz os erros no fim do bloco ----------
function finish(){
 if(B.kind==='normal'&&B.rtStart==null){
  const wrong=R.filter(r=>!r.ok&&!r.retest);
  if(wrong.length){
   const qm=new Map(B.qs.map(q=>[q.id,q]));
   B.rtStart=B.qs.length;B.qs=B.qs.concat(wrong.map(r=>qm.get(r.question_id)).filter(Boolean));
   if(B.qs.length>B.rtStart){save();return next()}
   B.rtStart=null}}
 counter()}
function nextRetest(i,q){
 const k=i-B.rtStart,t=B.qs.length-B.rtStart;
 C={m:null,r:[],t0:Date.now(),done:false,trace:NC.start()};
 let h=head(`Contra-ataque · refazendo ${k+1} de ${t}`)+`<section class='card'><div class='eyebrow'>Contra-ataque · ${esc(questionMeta(q))}</div><div class='compact muted'>Você errou esta questão neste bloco. Responda de novo, sem consultar.</div><div style='line-height:1.6;margin:10px 0 14px'>${txt(q.stem)}</div>`;
 q.alts.forEach((a,j)=>{h+=renderAlternative(a,j)});
 h+=`<div id='pre'>${preFields()}<button class='primary' id='resp' style='margin-top:16px'>Responder</button><div class='oq-msg' id='msg'></div></div><div id='post'></div></section>`;
 root.innerHTML=h;setBack(home);
 root.querySelectorAll('[data-m]').forEach(e=>e.onclick=()=>mk(+e.dataset.m));
 root.querySelectorAll('[data-r]').forEach(e=>e.onclick=()=>rs(+e.dataset.r));
 $('#resp').onclick=respRetest;window.scrollTo(0,0)}
function respRetest(){
 const q=B.qs[R.length];
 if(C.done||!capture())return;
 const o=R.find(r=>r.question_id===q.id&&!r.retest);
 if(!o)return;
 const ok=C.m===q.gab,secs=Math.min(86400,Math.round((Date.now()-C.t0)/1000));
 C.done=true;$('#pre').querySelectorAll('input,button').forEach(x=>x.disabled=true);
 q.alts.forEach((a,j)=>{const e=$('#a'+j);e.classList.remove('sel');e.querySelectorAll('button').forEach(b=>b.disabled=true);if(j===q.gab)e.classList.add('ok');else if(j===C.m)e.classList.add('bad')});
 R.push({question_id:q.id,subject:q.subject,tag:q.tag,art:q.art,n:q.n,ok,chosen:C.m,conf:CONF[C.conf],how:COMO[C.como],cmd_ok:true,cause:null,why:null,hit_how:null,belief:MIC.encode({v:2,f:'r',c:C.c,m:C.method,e:1,b:NC.snapshot(C.trace,q)}),rule:null,struck:C.r.map(x=>L[x]).sort().join(''),secs,diag:ok?'Acerto frágil':'Lacuna',p_k:o.p_k,p_f:o.p_f,p_g:o.p_g,retest:true});
 try{save()}catch(e){R.pop();C.done=false;$('#pre').querySelectorAll('input,button').forEach(x=>x.disabled=false);q.alts.forEach((a,j)=>{const e=$('#a'+j);e.classList.remove('ok','bad');e.querySelectorAll('button').forEach(b=>b.disabled=false)});upd();$('#msg').textContent='Não foi possível salvar o rascunho. Tente novamente.';return}
 const fim=R.length>=B.qs.length;
 $('#post').innerHTML=primaryFeedback(q,ok,C.m)+`<button class='primary' id='adv' style='margin-top:12px'>${fim?'Concluir bloco':'Avançar'}</button>`;
 $('#adv').onclick=()=>next();$('#post').scrollIntoView({behavior:'smooth'})}
// ---------- contra-ataque (resultado) e homologação ----------
const altTxt=(q,j)=>`${L[j]}) ${esc(q.alts[j])}`;
function counter(){
 const R1=R.filter(r=>!r.retest),RT=R.filter(r=>r.retest);
 const ac=R.filter(r=>r.ok).length,cnt={},tags={},bySub={};
 const qm=new Map(B.qs.map(q=>[q.id,q]));
 R.forEach(r=>{
  const s=bySub[r.subject]||(bySub[r.subject]={a:0,e:0});r.ok?s.a++:s.e++;
  if(r.retest)return;
  cnt[r.diag]=(cnt[r.diag]||0)+1;if(r.ok&&r.diag==='Acerto frágil'&&r.tag)tags[r.tag]=(tags[r.tag]||0)+1});
 const ent=R1.filter(r=>!r.ok).sort((a,b)=>ORD(a.diag)-ORD(b.diag));
 const plan=PRIO.filter(d=>cnt[d]).map(d=>`<li><b>${esc(d)}</b> ×${cnt[d]}: ${esc(ACOES[d])}</li>`).join('')+(cnt['Acerto frágil']?`<li><b>Acerto frágil</b> ×${cnt['Acerto frágil']}: ${esc(ACOES['Acerto frágil'])}</li>`:'');
 const planHtml=plan?`<ol>${plan}${ent.length?'<li>As questões erradas entram no Banco Recuperação e saem quando você acertar com certeza (p ≥ 95%). Com 20 no banco, o bloco de recuperação vira obrigatório.</li>':''}</ol>`:'<p class="muted">Sem erros nem acertos frágeis neste bloco. Siga para o próximo bloco.</p>';
 const rtAc=RT.filter(r=>r.ok).length;
 const rtHtml=RT.length?`<h3 class='section'>Contra-ataque</h3><p class='compact'>Você refez ${RT.length} questão${RT.length===1?'':'ões'} errada${RT.length===1?'':'s'}: <b class='green'>${rtAc} certa${rtAc===1?'':'s'}</b> e <b class='red'>${RT.length-rtAc} errada${RT.length-rtAc===1?'':'s'}</b>. As respostas do contra-ataque entram no percentual da bateria (${R1.length} + ${RT.length} = ${R.length} respostas). Todas as questões erradas seguem no Banco Recuperação.</p>`:'';
 const cards=ent.map(r=>{const q=qm.get(r.question_id);
  const rt=RT.find(x=>x.question_id===r.question_id);
  return `<div class='discipline'><div class='row'><span class='id'>Questão ${esc(r.n)}</span><span class='tag'>${esc(MIC.label(r))}</span></div><div class='compact' style='margin:8px 0'>${txt(q.stem)}</div><div class='compact'><b class='red'>Você marcou:</b> ${altTxt(q,r.chosen)}</div><div class='compact'><b class='green'>Gabarito:</b> ${altTxt(q,q.gab)}</div>${rt?`<div class='compact'><b>No contra-ataque:</b> ${rt.ok?'acertou':'errou de novo ('+altTxt(q,rt.chosen)+')'}</div>`:''}<div class='oq-com'>${txt(q.comment)}</div><p class='compact'><b>O que fazer:</b> ${esc(MIC.action(r)||ACOES[r.diag]||ACOES['Lacuna'])}${MIC.followLabel(r)?`<span class='muted'> · Detalhe: ${esc(MIC.followLabel(r))}</span>`:''}</p></div>`}).join('');
 const motor=`<div class='tablewrap'><table><thead><tr><th>Assunto</th><th>Questões</th><th>Acertos</th><th>Erros</th><th>Revisão</th></tr></thead><tbody>${Object.entries(bySub).map(([k,v])=>`<tr><td><span class='id'>${k}</span></td><td class='num'>${v.a+v.e}</td><td class='num green'>${v.a}</td><td class='num red'>${v.e}</td><td class='num'>+1</td></tr>`).join('')}</tbody></table></div>`;
 const h=head('Contra-ataque dos erros')+`<section class='card'><div class='eyebrow'>Resultado do bloco</div><p><b>${ac}/${R.length}</b> acertos · tempo médio ${Math.round(R.reduce((s,r)=>s+r.secs,0)/R.length)}s</p>${rtHtml}<h3 class='section'>O que fazer agora</h3>${planHtml}<h3 class='section'>Erros do bloco (${ent.length})</h3>${cards||'<p class="muted">Nenhum.</p>'}<section class='mo-fold-sub' data-mo-fold='oq-finish-profile' data-mo-fold-default='closed'><h3 class='section'>Perfil cognitivo declarado</h3><p class='compact muted'>${R1.map(r=>esc('Q'+r.n+': '+MIC.label(r))).join(' · ')}</p><h3 class='section'>Categorias de encaminhamento</h3><div class='tablewrap'><table><thead><tr><th>Diagnóstico</th><th>Qtd</th></tr></thead><tbody>${Object.entries(cnt).map(([k,v])=>`<tr><td>${esc(k)}</td><td class='num'>${v}</td></tr>`).join('')}</tbody></table></div><h3 class='section'>Alvos do Banco Reforço (acertos com dúvida)</h3><div>${Object.keys(tags).length?Object.entries(tags).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<span class='tag'>${esc(k)} ×${v}</span> `).join(''):'<p class="muted">Sem alvos.</p>'}</div></section><h3 class='section'>Resultado que segue para o motor principal</h3>${motor}<p class='compact muted'>Toda questão respondida soma no desempenho do próprio assunto, e cada assunto do bloco recebe +1 revisão. Confiança, causa e diagnóstico ficam aqui.</p><button class='primary' id='hom' style='margin-top:14px'>Finalizar e homologar</button><div class='oq-msg' id='hm'></div></section>`;
 root.innerHTML=h;setBack(home);$('#hom').onclick=homologar;
 window.scrollTo(0,0)}
const MCO_DISC=['Legislação Institucional','Direito Constitucional','Português','Direito Penal','Direito Processual Penal','Direito Penal Militar','Leis Especiais','Legislação de Trânsito','Informática'];
async function cicloMsg(block){
 const st=ok_(await client.from('mo_state').select('records').maybeSingle()),rs=(st&&st.records)||[];
 const hex=block.replace(/-/g,'');
 const hit=rs.find(x=>typeof x.key==='string'&&x.key.startsWith('mco-')&&x.key.endsWith('-quiz-'+hex));
 const done=new Set(),asg=new Map(),tot=new Map();
 rs.forEach(x=>{tot.set(x.subject,(tot.get(x.subject)||0)+x.r);const m=/^mco-(\d+)-(\d{3})-(rev|quiz|void)-/.exec(x.key||'');if(m){asg.set(+m[1],x.subject);if(x.kind!=='void')done.add(+m[1])}});
 let step=0;while(done.has(step))step++;
 const disc=MCO_DISC[step%9];
 let cur=asg.get(step);
 if(!cur){const q=BASE.filter(x=>x.disciplina===disc);cur=q.reduce((b,x)=>(tot.get(x.id)||0)<(tot.get(b.id)||0)?x:b,q[0]).id}
 const nome=(TOPIC.get(cur)||{}).assunto||'';
 if(hit){const n=+hit.key.split('-')[1];return ` Ciclo: etapa ${n%9+1}/9 concluída com este bloco. Próxima etapa (${step%9+1}/9): ${disc}, ${cur} ${nome}.`}
 return ` Ciclo: este bloco não era do assunto da etapa atual, então o ciclo não avançou. Etapa atual (${step%9+1}/9): ${disc}, ${cur} ${nome}.`}
async function homologar(){
 const b=$('#hom'),m=$('#hm');b.disabled=true;m.textContent='Gravando…';
 try{
  const payload=R.map(r=>({question_id:r.question_id,chosen:r.chosen,conf:r.conf,how:r.how,cmd_ok:r.cmd_ok,cause:r.cause,why:r.why,hit_how:r.hit_how,belief:r.belief,rule:r.rule,struck:r.struck,secs:r.secs,diag:r.diag,p_k:r.p_k,p_f:r.p_f,p_g:r.p_g,retest:!!r.retest}));
  const n=ok_(await client.rpc('mo_homologar_bloco',{p_block:B.id,p_attempts:payload,p_date:today()}));
  localStorage.removeItem(draftKey());
  // Somente sinal de invalidação; o Início relê a versão oficial, sem confiar em totais do iframe.
  try{if(window.parent!==window&&window.parent.location.origin===location.origin)window.parent.dispatchEvent(new window.parent.CustomEvent('mo:oq-homologated'))}catch{}
  let ciclo='';try{ciclo=await cicloMsg(B.id)}catch(e){}
  m.dataset.blockId=B.id;m.className='oq-msg oq-ok';m.textContent=`Bloco homologado: ${R.length} questões somadas ao desempenho, em ${n} assunto${n===1?'':'s'}, com +1 revisão em cada um.`+ciclo;
  b.textContent='Voltar';b.disabled=false;b.onclick=()=>home()
 }catch(e){b.disabled=false;m.className='oq-msg';m.textContent='Não foi possível homologar: '+e.message+(/duplicate|unique/i.test(e.message)?' (este bloco já foi homologado).':'. O bloco continua salvo; tente novamente.')}}
boot().catch(e=>{root.innerHTML=head('')+`<div class='notice'>${esc(e.message)}</div>`;setBack(toPainel)});
})();
