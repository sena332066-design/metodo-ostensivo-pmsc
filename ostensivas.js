'use strict';
(()=>{
const BASE=window.MO_BASE||[],TOPIC=new Map(BASE.map(x=>[x.id,x]));
const client=supabase.createClient(window.MO_CONFIG.url,window.MO_CONFIG.publishableKey);
const $=s=>document.querySelector(s),root=$('#oq');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const txt=s=>esc(s).replace(/\n/g,'<br>');
const L='ABCDE',LIMIT=20,THR=0.95,BLOCK=10;
const ok_=r=>{if(r.error)throw Error(r.error.message);return r.data};
const uuid=()=>crypto.randomUUID();
const today=()=>new Date().toLocaleDateString('sv-SE');
// ---------- Bayes ----------
const P_OK=[0.93,0.05,0.20],P_CONF=[[0.05,0.25,0.70],[0,0.20,0.80],[0.60,0.35,0.05]],P_COMO=[[0.70,0.20,0.10,0],[0.55,0.15,0.30,0],[0,0.30,0.20,0.50]];
const CONF=['chute','duvida','certeza'],COMO=['sabia','eliminei','reconheci','chutei'],PRIOR=[0.55,0.15,0.30],FORGET=0.02;
const lik=(s,ok,c,h)=>(ok?P_OK[s]:1-P_OK[s])*P_CONF[s][c]*Math.max(P_COMO[s][h],1e-3);
function bayes(post,ok,c,h,gap){
 const f=1-Math.pow(1-FORGET,Math.max(gap,0));let [k,fa,g]=post;g+=k*f;k*=1-f;
 let w=[k*lik(0,ok,c,h),fa*lik(1,ok,c,h),g*lik(2,ok,c,h)];const z=w.reduce((a,b)=>a+b,0)||1e-12;w=w.map(x=>x/z);
 return ok?[w[0]+w[2]*0.15,w[1],w[2]*0.85]:[w[0]+w[1]*0.70+w[2]*0.35,w[1]*0.30,w[2]*0.65]}
function diagnose(ok,c,h,cmdOk,cause,prior){
 if(ok)return(c!==2||h===2||h===3)?'Acerto frágil':'Domínio';
 if(!cmdOk||cause==='leitura')return'Desatenção';
 const w=[0,1,2].map(s=>prior[s]*lik(s,false,c,h));const s=w.indexOf(Math.max(...w));
 if(s===1)return'Falso conhecimento';if(s===0)return'Desatenção';
 return({confusao:'Confusão entre dispositivos',pressa:'Pressa',chute:'Chute'})[cause]||'Lacuna'}
// Beta(a,b) CDF
function lgam(x){const c=[76.18009172947146,-86.50532032941677,24.01409824083091,-1.231739572450155,0.1208650973866179e-2,-0.5395239384953e-5];let y=x,t=x+5.5;t-=(x+.5)*Math.log(t);let s=1.000000000190015;for(const v of c)s+=v/++y;return-t+Math.log(2.5066282746310005*s/x)}
function betacf(x,a,b){let qab=a+b,qap=a+1,qam=a-1,c=1,d=1-qab*x/qap;if(Math.abs(d)<1e-30)d=1e-30;d=1/d;let h=d;for(let m=1;m<=200;m++){const m2=2*m;let aa=m*(b-m)*x/((qam+m2)*(a+m2));d=1+aa*d;if(Math.abs(d)<1e-30)d=1e-30;c=1+aa/c;if(Math.abs(c)<1e-30)c=1e-30;d=1/d;h*=d*c;aa=-(a+m)*(qab+m)*x/((a+m2)*(qap+m2));d=1+aa*d;if(Math.abs(d)<1e-30)d=1e-30;c=1+aa/c;if(Math.abs(c)<1e-30)c=1e-30;d=1/d;const del=d*c;h*=del;if(Math.abs(del-1)<3e-9)break}return h}
function betacdf(x,a,b){if(x<=0)return 0;if(x>=1)return 1;const bt=Math.exp(lgam(a+b)-lgam(a)-lgam(b)+a*Math.log(x)+b*Math.log(1-x));return x<(a+1)/(a+b+2)?bt*betacf(x,a,b)/a:1-bt*betacf(1-x,b,a)/b}
window.__oq={bayes,diagnose,betacdf};
// ---------- estado ----------
let uid=null,D={},C=null,R=[],B=null;
const draftKey=()=>'oq_draft_'+uid;
async function boot(){
 const {data}=await client.auth.getSession();
 if(!data.session)return login();
 uid=data.session.user.id;await home()}
function head(sub,right=''){return `<div class="oq-head"><div><div class="eyebrow">Método Ostensivo · BASE 179</div><h1>Questões Ostensivas</h1><p class="viewlabel">${sub}</p></div><div class="file-actions">${right}<a class="button" href="index.html" style="text-decoration:none;display:inline-flex;align-items:center">Painel</a></div></div>`}
function login(msg=''){root.innerHTML=head('Acesso privado')+`<form id="lf" class="card stack" style="max-width:420px"><label for="em" class="muted">E-mail</label><input id="em" type="email" autocomplete="username" required><label for="pw" class="muted">Senha</label><input id="pw" type="password" autocomplete="current-password" required><button class="primary" type="submit">Entrar</button><p class="oq-msg">${esc(msg)}</p></form>`;
 $('#lf').onsubmit=async e=>{e.preventDefault();const r=await client.auth.signInWithPassword({email:$('#em').value,password:$('#pw').value});if(r.error)return login('Não foi possível entrar.');boot()}}
// ---------- home ----------
async function home(){
 root.innerHTML=head('Carregando…');
 try{
  const [qs,rec,ref,cal,vul,st,nec]=await Promise.all([
   client.from('mo_questions').select('id,subject,tipo,n,banco,tag').order('subject').order('tipo').order('n'),
   client.from('mo_recuperacao').select('*'),client.from('mo_reforco_pendente').select('*'),
   client.from('mo_calibracao').select('*'),client.from('mo_vulnerability').select('*'),
   client.from('mo_state').select('records').maybeSingle(),client.from('mo_reforco_necessidade').select('*')]);
  D={qs:ok_(qs),rec:ok_(rec),ref:ok_(ref),cal:ok_(cal),vul:ok_(vul),records:(ok_(st)||{}).records||[],nec:ok_(nec)}
 }catch(e){root.innerHTML=head('')+`<div class="notice">${esc(e.message)}</div>`;return}
 const recP=D.rec.filter(r=>r.pendente),refP=D.nec.reduce((s,x)=>s+x.necessidades,0),refQ=D.ref.length;
 D.recP=recP;D.refP=refP;
 const lockRec=recP.length>=LIMIT,lockRef=refP>=LIMIT&&refQ>0,locked=lockRec||lockRef;
 const draft=JSON.parse(localStorage.getItem(draftKey())||'null');
 const bank=(t,n,desc)=>`<section class="card"><div class="eyebrow">${t}</div><div class="oq-count ${n>=LIMIT?'red':n>=15?'yellow':''}">${n}<span class="muted" style="font-size:16px"> / ${LIMIT}</span></div><div class="oq-bar ${n>=LIMIT?'red':''}"><i style="width:${Math.min(100,100*n/LIMIT)}%"></i></div><p class="compact muted">${desc}</p></section>`;
 let h=head('Bancos, blocos e inteligência de erro')+(draft?`<div class="notice">Há um bloco em andamento (${draft.results.length}/${draft.qids.length}). <button class="primary" id="resume">Continuar bloco</button></div>`:'');
 h+=`<div class="oq-grid">${bank('Banco Recuperação',recP.length,'Questões que você errou e ainda precisam ser refeitas.')}${bank('Banco Reforço',refP,`Acertos com dúvida e pegadinhas vulneráveis a treinar com questões novas. Questões disponíveis agora: ${refQ}.`)}</div>`;
 if(locked){h+=`<div class="oq-alert"><b>Ação obrigatória.</b> ${lockRec?'O Banco Recuperação':'O Banco Reforço'} chegou a ${LIMIT}. Faça o bloco abaixo para liberar novos blocos.<div class="file-actions"><button class="primary" id="mand">Fazer bloco obrigatório</button></div></div>`}
 else{
  const subs=[...new Set(D.qs.filter(q=>q.banco==='principal').map(q=>q.subject))];
  h+=`<section class="card stack"><h2>Novo bloco</h2>${subs.length?`<div class="field"><label for="ss">Assunto</label><select id="ss">${subs.map(s=>`<option value="${s}">${s} — ${esc(TOPIC.get(s)?.assunto||'')}</option>`).join('')}</select></div><div class="field"><label for="tt">Tipo</label><select id="tt"></select></div><button class="primary" id="go">Iniciar bloco de até ${BLOCK} questões</button>`:'<p class="muted">Nenhuma questão cadastrada.</p>'}</section>`}
 h+=insights();root.innerHTML=h;
 if($('#resume'))$('#resume').onclick=()=>resume(draft);
 if($('#mand'))$('#mand').onclick=()=>startMandatory(lockRec?'rec':'ref');
 if($('#ss')){const f=()=>{const ts=[...new Set(D.qs.filter(q=>q.banco==='principal'&&q.subject===$('#ss').value).map(q=>q.tipo))];$('#tt').innerHTML=ts.map(t=>`<option value="${t}">Tipo ${t}</option>`).join('')};$('#ss').onchange=f;f();$('#go').onclick=()=>startNormal($('#ss').value,$('#tt').value)}}
function insights(){
 const bySub={};D.records.forEach(r=>{const s=bySub[r.subject]||(bySub[r.subject]={a:0,e:0});s.a+=r.a||0;s.e+=r.e||0});
 const al=Object.entries(bySub).map(([id,s])=>{const n=s.a+s.e,A=1+s.a,Bb=1+s.e,p=betacdf(0.80,A,Bb),m=A/(A+Bb),sd=Math.sqrt(A*Bb/((A+Bb)**2*(A+Bb+1)));return{id,n,p,m,lo:Math.max(0,m-1.96*sd),hi:Math.min(1,m+1.96*sd)}}).filter(x=>x.n>=20&&x.p>=0.90).sort((a,b)=>b.p-a.p).slice(0,5);
 let h=`<section class="card"><h2>Alerta bayesiano por assunto</h2><p class="compact muted">Aparece quando a probabilidade de o seu desempenho real estar abaixo de 80% chega a 90%, com pelo menos 20 questões.</p>`;
 h+=al.length?al.map(x=>`<div class="discipline"><div class="row"><span class="id">${x.id}</span><strong class="red num">${(100*x.p).toFixed(0)}% de chance de estar abaixo de 80%</strong></div><div class="strong">${esc(TOPIC.get(x.id)?.assunto||'')}</div><div class="compact muted">${x.n} questões · estimativa ${(100*x.m).toFixed(1)}% (IC95% ≈ ${(100*x.lo).toFixed(0)}–${(100*x.hi).toFixed(0)}%)</div></div>`).join(''):'<p class="muted section">Sem alertas.</p>';
 h+='</section>';
 const cm=Object.fromEntries(D.cal.map(c=>[c.conf,c]));
 h+=`<section class="card"><h2>Calibração da sua confiança</h2><p class="compact muted">Quanto você acerta em cada nível de confiança informado.</p><div class="grid" style="grid-template-columns:repeat(3,minmax(0,1fr))">${['chute','duvida','certeza'].map(k=>{const c=cm[k];return `<div class="metric"><label>${{chute:'Chute',duvida:'Dúvida',certeza:'Certeza'}[k]}</label><strong>${c&&c.n?(100*c.acertos/c.n).toFixed(0)+'%':'—'}</strong><span class="compact muted">${c?c.n:0} respostas</span></div>`}).join('')}</div></section>`;
 const vu=D.vul.filter(v=>v.falhas>0&&v.tag).sort((a,b)=>b.falhas-a.falhas).slice(0,6);
 h+=`<section class="card"><h2>Mapa de pegadinhas</h2>${vu.length?vu.map(v=>`<div class="row discipline"><span><span class="id">${v.subject}</span> ${esc(v.tag)}</span><strong class="num">${v.falhas}/${v.total} falhas${v.falso_conhecimento?` · ${v.falso_conhecimento} falso conhecimento`:''}</strong></div>`).join(''):'<p class="muted section">Sem dados ainda.</p>'}</section>`;
 return h}
// ---------- montagem do bloco ----------
async function fetchQs(ids){const qs=ok_(await client.from('mo_questions').select('*').in('id',ids));const m=new Map(qs.map(q=>[q.id,q]));return ids.map(i=>m.get(i)).filter(Boolean)}
async function priors(ids){
 const rows=ok_(await client.from('mo_attempts').select('question_id,p_k,p_f,p_g,created_at').in('question_id',ids).order('created_at',{ascending:false}));
 const m=new Map();rows.forEach(r=>{if(!m.has(r.question_id))m.set(r.question_id,{p:[r.p_k,r.p_f,r.p_g],at:r.created_at})});return m}
async function startNormal(subject,tipo){
 const pend=D.rec.filter(r=>r.pendente);
 const sameSub=pend.filter(r=>r.subject===subject),others=pend.filter(r=>r.subject!==subject);
 const ids=[...sameSub,...others].slice(0,4).map(r=>r.question_id);
 D.ref.filter(r=>r.subject===subject).slice(0,3).forEach(r=>{if(!ids.includes(r.question_id))ids.push(r.question_id)});
 const cand=D.qs.filter(q=>q.banco==='principal'&&q.subject===subject&&q.tipo===tipo&&!ids.includes(q.id));
 const att=ok_(await client.from('mo_attempts').select('question_id,created_at').eq('subject',subject).order('created_at',{ascending:false}));
 const last=new Map();att.forEach(a=>{if(!last.has(a.question_id))last.set(a.question_id,a.created_at)});
 cand.sort((a,b)=>{const la=last.get(a.id),lb=last.get(b.id);if(!la&&!lb)return a.n-b.n;if(!la)return-1;if(!lb)return 1;return la<lb?-1:1});
 ids.push(...cand.slice(0,BLOCK-ids.length).map(q=>q.id));
 if(!ids.length)return alert('Sem questões disponíveis.');
 begin(ids,'normal')}
function startMandatory(which){
 const rows=which==='rec'?D.rec.filter(r=>r.pendente).map(r=>r.question_id):D.ref.map(r=>r.question_id);
 begin(rows.slice(0,LIMIT),'obrigatorio-'+which)}
async function begin(ids,kind){
 const [qs,pri]=await Promise.all([fetchQs(ids),priors(ids)]);
 B={id:uuid(),kind,qs,pri,started:Date.now()};R=[];save();next()}
async function resume(d){
 const [qs,pri]=await Promise.all([fetchQs(d.qids),priors(d.qids)]);
 B={id:d.blockId,kind:d.kind,qs,pri,started:d.started};R=d.results;next()}
function save(){localStorage.setItem(draftKey(),JSON.stringify({blockId:B.id,kind:B.kind,qids:B.qs.map(q=>q.id),results:R,started:B.started}))}
// ---------- fluxo da questão ----------
const cmdOf=s=>/INCORRET|EXCETO|\bN[ÃA]O\b/.test(s)?'inc':'cor';
function next(){
 const i=R.length;if(i>=B.qs.length)return counter();
 const q=B.qs[i];C={m:null,r:[],t0:Date.now(),done:false};
 let h=head(`Bloco · questão ${i+1} de ${B.qs.length}`)+`<section class="card"><div class="eyebrow">${q.subject} · Tipo ${q.tipo} · Questão ${q.n}</div><div style="line-height:1.6;margin:10px 0 14px">${txt(q.stem)}</div>`;
 q.alts.forEach((a,j)=>{h+=`<div class="oq-alt" id="a${j}"><button class="oq-mark" data-m="${j}">${L[j]}</button><div class="oq-txt" data-m="${j}">${esc(a)}</div><button class="oq-cut subtle" data-r="${j}">✂ riscar</button></div>`});
 const opt=(n,v,t)=>`<label class="oq-opt"><input type="radio" name="${n}" value="${v}"> ${t}</label>`;
 h+=`<div id="pre"><fieldset class="oq-fs"><legend>1. Confiança</legend>${opt('conf',0,'Chute')}${opt('conf',1,'Dúvida')}${opt('conf',2,'Certeza')}</fieldset><fieldset class="oq-fs"><legend>2. Como você decidiu?</legend>${opt('como',0,'Sabia a regra')}${opt('como',1,'Eliminei riscando')}${opt('como',2,'Reconheci o termo')}${opt('como',3,'Chutei')}</fieldset><fieldset class="oq-fs"><legend>3. O que o comando pedia?</legend>${opt('cmd','cor','Assinalar a correta / as corretas')}${opt('cmd','inc','Assinalar a INCORRETA / EXCETO / NÃO')}${opt('cmd','nao','Não reparei')}</fieldset><button class="primary" id="resp" style="margin-top:16px">Responder</button><div class="oq-msg" id="msg"></div></div><div id="post"></div></section>`;
 root.innerHTML=h;
 root.querySelectorAll('[data-m]').forEach(e=>e.onclick=()=>mk(+e.dataset.m));
 root.querySelectorAll('[data-r]').forEach(e=>e.onclick=()=>rs(+e.dataset.r));
 $('#resp').onclick=resp}
function upd(){B.qs[R.length].alts.forEach((a,j)=>{const e=$('#a'+j);e.classList.toggle('sel',C.m===j);e.classList.toggle('struck',C.r.includes(j))})}
function mk(j){if(C.done||C.r.includes(j))return;C.m=C.m===j?null:j;upd()}
function rs(j){if(C.done)return;const p=C.r.indexOf(j);if(p>=0)C.r.splice(p,1);else{C.r.push(j);if(C.m===j)C.m=null}upd()}
const val=n=>{const e=document.querySelector(`input[name=${n}]:checked`);return e?e.value:null};
function resp(){
 const q=B.qs[R.length];const conf=val('conf'),como=val('como'),cmd=val('cmd');
 if(C.m===null||conf===null||como===null||cmd===null){$('#msg').textContent='Marque uma alternativa e responda às 3 perguntas.';return}
 Object.assign(C,{done:true,conf:+conf,como:+como,cmd,secs:Math.min(86400,Math.round((Date.now()-C.t0)/1000)),ok:C.m===q.gab});C.cmdOk=cmd===cmdOf(q.stem);
 $('#pre').querySelectorAll('input,button').forEach(x=>x.disabled=true);
 q.alts.forEach((a,j)=>{const e=$('#a'+j);if(j===q.gab)e.classList.add('ok');else if(j===C.m)e.classList.add('bad')});
 const opt=(n,v,t)=>`<label class="oq-opt"><input type="radio" name="${n}" value="${v}"> ${t}</label>`;
 let h=`<div class="oq-com"><b>Gabarito: ${L[q.gab]}.</b> ${txt(q.comment)}</div><div class="oq-an">`;
 if(C.ok)h+=`<b>Análise do acerto</b><fieldset class="oq-fs"><legend>Como você acertou?</legend>${opt('ac','artigo','Sabia o artigo')}${opt('ac','elim','Eliminei as outras')}${opt('ac','assoc','Acertei por associação')}</fieldset>`;
 else{h+=`<b>Análise do erro</b><fieldset class="oq-fs"><legend>A. Causa principal</legend>${opt('causa','lacuna','Não sabia o conteúdo')}${opt('causa','confusao','Sabia, mas confundi com outro artigo ou termo')}${opt('causa','leitura','Li errado o comando ou uma palavra')}${opt('causa','pegadinha','Caí na troca de termo, número, prazo ou autoridade')}${opt('causa','pressa','Pressa ou cansaço')}${opt('causa','chute','Chutei')}</fieldset><fieldset class="oq-fs"><legend>B. Por que você acreditou na alternativa ${L[C.m]}?</legend>${opt('why','lei','Parecia com o texto da lei')}${opt('why','visto','Já tinha visto assim')}${opt('why','familiar','A palavra me era familiar')}${opt('why','outro','Outro motivo')}</fieldset>`;
  if(C.conf===2)h+=`<fieldset class="oq-fs"><legend>C. Você tinha certeza. Escreva em uma linha a regra que achava valer:</legend><textarea id="belief" rows="2" maxlength="500"></textarea></fieldset>`;
  h+=`<fieldset class="oq-fs"><legend>${C.conf===2?'D':'C'}. Reescreva a regra correta, de memória, em uma frase:</legend><textarea id="rule" rows="2" maxlength="500"></textarea></fieldset>`}
 h+=`<div class="oq-msg" id="msg2"></div><button class="primary" id="adv" style="margin-top:12px">${R.length+1<B.qs.length?'Avançar':'Concluir bloco'}</button></div>`;
 $('#post').innerHTML=h;$('#adv').onclick=advance;$('#post').scrollIntoView({behavior:'smooth'})}
function advance(){
 const q=B.qs[R.length],m=$('#msg2');
 if(C.ok){C.hit=val('ac');if(!C.hit){m.textContent='Responda como você acertou.';return}}
 else{C.cause=val('causa');C.why=val('why');C.rule=($('#rule').value||'').trim();C.belief=$('#belief')?$('#belief').value.trim():'';
  if(!C.cause||!C.why||C.rule.length<5||($('#belief')&&C.belief.length<5)){m.textContent='Complete a análise (textos com ao menos 5 caracteres).';return}}
 const pr=B.pri.get(q.id),prior=pr?pr.p:PRIOR,gap=pr?Math.max(0,Math.round((Date.now()-new Date(pr.at))/864e5)):0;
 const diag=diagnose(C.ok,C.conf,C.como,C.cmdOk,C.cause,prior),post=bayes(prior,C.ok,C.conf,C.como,gap);
 R.push({question_id:q.id,subject:q.subject,tag:q.tag,art:q.art,n:q.n,ok:C.ok,chosen:C.m,conf:CONF[C.conf],how:COMO[C.como],cmd_ok:C.cmdOk,cause:C.ok?null:C.cause,why:C.ok?null:C.why,hit_how:C.ok?C.hit:null,belief:(C.belief||'').slice(0,500)||null,rule:(C.rule||'').slice(0,500)||null,struck:C.r.map(x=>L[x]).sort().join(''),secs:C.secs,diag,p_k:post[0],p_f:post[1],p_g:post[2]});
 save();next()}
// ---------- contra-ataque e homologação ----------
function counter(){
 const ac=R.filter(r=>r.ok).length,cnt={},tags={},bySub={};
 R.forEach(r=>{cnt[r.diag]=(cnt[r.diag]||0)+1;if(r.ok&&r.diag==='Acerto frágil'&&r.tag)tags[r.tag]=(tags[r.tag]||0)+1;const s=bySub[r.subject]||(bySub[r.subject]={a:0,e:0});r.ok?s.a++:s.e++});
 const ent=R.filter(r=>!r.ok);
 let h=head('Contra-ataque dos erros')+`<section class="card"><div class="eyebrow">Resultado do bloco</div><p><b>${ac}/${R.length}</b> acertos · tempo médio ${Math.round(R.reduce((s,r)=>s+r.secs,0)/R.length)}s</p><h3 class="section">Perfil dos erros</h3><div class="tablewrap"><table><thead><tr><th>Diagnóstico</th><th>Qtd</th></tr></thead><tbody>${Object.entries(cnt).map(([k,v])=>`<tr><td>${esc(k)}</td><td class="num">${v}</td></tr>`).join('')}</tbody></table></div><h3 class="section">Alvos do Banco Reforço (acertos com dúvida)</h3>${Object.keys(tags).length?Object.entries(tags).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<span class="tag">${esc(k)} ×${v}</span> `).join(''):'<p class="muted">Sem alvos.</p>'}<h3 class="section">Entram no Banco Recuperação (${ent.length})</h3>${ent.length?'<ul>'+ent.map(r=>`<li>Questão ${r.n} (art. ${esc(r.art||'')}) — ${esc(r.diag)}</li>`).join('')+'</ul>':'<p class="muted">Nenhuma.</p>'}<h3 class="section">Resultado que segue para o motor principal</h3><div class="tablewrap"><table><thead><tr><th>Assunto</th><th>Questões</th><th>Acertos</th><th>Erros</th><th>Revisão</th></tr></thead><tbody>${Object.entries(bySub).map(([k,v])=>`<tr><td><span class="id">${k}</span></td><td class="num">${v.a+v.e}</td><td class="num green">${v.a}</td><td class="num red">${v.e}</td><td class="num">+1</td></tr>`).join('')}</tbody></table></div><p class="compact muted">Só quantidade, acertos, erros e a revisão da bateria somam no desempenho. Confiança, causa e diagnóstico ficam aqui.</p><button class="primary" id="hom" style="margin-top:14px">Finalizar e homologar</button><div class="oq-msg" id="hm"></div></section>`;
 root.innerHTML=h;$('#hom').onclick=homologar}
async function homologar(){
 const b=$('#hom'),m=$('#hm');b.disabled=true;m.textContent='Gravando…';
 try{
  const payload=R.map(r=>({question_id:r.question_id,chosen:r.chosen,conf:r.conf,how:r.how,cmd_ok:r.cmd_ok,cause:r.cause,why:r.why,hit_how:r.hit_how,belief:r.belief,rule:r.rule,struck:r.struck,secs:r.secs,diag:r.diag,p_k:r.p_k,p_f:r.p_f,p_g:r.p_g}));
  ok_(await client.rpc('mo_homologar_bloco',{p_block:B.id,p_attempts:payload,p_date:today()}));
  localStorage.removeItem(draftKey());
  m.className='oq-msg oq-ok';m.textContent='Bloco homologado: tentativas gravadas e resultado somado ao desempenho.';
  b.textContent='Voltar';b.disabled=false;b.onclick=()=>home()
 }catch(e){b.disabled=false;m.className='oq-msg';m.textContent='Não foi possível homologar: '+e.message+(/duplicate|unique/i.test(e.message)?' (este bloco já foi homologado).':'. O bloco continua salvo; tente novamente.')}}
boot().catch(e=>{root.innerHTML=head('')+`<div class="notice">${esc(e.message)}</div>`});
})();
