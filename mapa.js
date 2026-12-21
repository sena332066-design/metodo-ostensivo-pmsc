/* Mapa de Erros. Somente leitura: lê mo_questions, mo_attempts e mo_recuperacao, com as mesmas regras do QO. */
(function(){
'use strict';
const root=document.getElementById('mp');
if(!root||!window.supabase||!window.MO_CONFIG||!window.MO_BASE)return;
const META=0.95,NBAT=10;
const BASE=window.MO_BASE,TOPIC=new Map(BASE.map(x=>[x.id,x]));
const DISC=[...new Set(BASE.map(x=>x.disciplina))];
function tok(){try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^sb-.*-auth-token$/.test(k)){const v=JSON.parse(localStorage.getItem(k));return(v&&(v.access_token||(v.currentSession&&v.currentSession.access_token)))||null}}}catch(e){}return null}
function mk(){const t=tok();if(!t)throw new Error('sem sessão: entre no Painel Geral e abra de novo');
 return supabase.createClient(window.MO_CONFIG.url,window.MO_CONFIG.publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{Authorization:'Bearer '+t}}})}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pc=v=>v===null||v===undefined?'—':Math.round(100*v)+'%';
const ok_=r=>{if(r.error)throw r.error;return r.data};
const ST={sq:'Sem questões',sc:'Sem contato',fm:'Em formação',ab:'Abaixo da meta',ok:'Meta atingida'};
async function attempts(c){
 const out=[];
 for(let from=0;;from+=1000){
  const r=ok_(await c.from('mo_attempts').select('subject,question_id,block_id,ok,created_at,diag,tag,p_k').order('created_at',{ascending:false}).range(from,from+999));
  out.push(...r);if(r.length<1000)break}
 return out}
async function questions(c){
 const out=[];
 for(let from=0;;from+=1000){
  const r=ok_(await c.from('mo_questions').select('id,subject,banco').range(from,from+999));
  out.push(...r);if(r.length<1000)break}
 return out}
function compute(qs,att,rec){
 const pri=new Set(qs.filter(q=>q.banco==='principal').map(q=>q.id));
 const qsub=new Map(qs.map(q=>[q.id,q.subject]));
 const S=new Map();
 const get=id=>{let s=S.get(id);if(!s)S.set(id,s={tot:0,att:0,err:0,fa:0,fn:0,bl:new Map(),dg:{},tg:{},dom:0,last:new Map(),rec:0});return s};
 qs.forEach(q=>{if(q.banco==='principal')get(q.subject).tot++});
 const seen=new Set();
 [...att].reverse().forEach(a=>{
  const s=get(a.subject),isP=pri.has(a.question_id),f=isP&&!seen.has(a.question_id);
  seen.add(a.question_id);s.last.set(a.question_id,a);s.att++;
  if(!a.ok){s.err++;if(a.diag)s.dg[a.diag]=(s.dg[a.diag]||0)+1;if(a.diag==='Falso conhecimento'&&a.tag)s.tg[a.tag]=(s.tg[a.tag]||0)+1}
  if(f){s.fn++;if(a.ok)s.fa++;
   let b=s.bl.get(a.block_id);if(!b)s.bl.set(a.block_id,b={a:0,n:0,t:a.created_at});
   b.n++;if(a.ok)b.a++;if(a.created_at>b.t)b.t=a.created_at}});
 rec.forEach(r=>{if(r.pendente){const id=qsub.get(r.question_id);if(id)get(id).rec++}});
 const acc=l=>{const n=l.reduce((q,b)=>q+b.n,0);return n?l.reduce((q,b)=>q+b.a,0)/n:null};
 const R=new Map();
 S.forEach((s,id)=>{
  s.last.forEach((a,qid)=>{if(pri.has(qid)&&a.ok&&a.p_k>=META)s.dom++});
  const bl=[...s.bl.values()].sort((x,y)=>x.t<y.t?1:-1);
  s.nb=bl.length;s.first=s.fn?s.fa/s.fn:null;s.real=bl.length>=NBAT?acc(bl.slice(0,NBAT)):null;
  s.st=s.att===0?(s.tot===0?'sq':'sc'):s.real===null?'fm':s.real<META?'ab':'ok';
  R.set(id,s)});
 return R}
const empty=()=>({tot:0,att:0,err:0,fa:0,fn:0,nb:0,first:null,real:null,dg:{},tg:{},dom:0,rec:0,st:'sq'});
const top=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,5);
function cell(x,s){
 const n=x.id.replace('#','');
 const lab=s.st==='fm'?pc(s.first):s.st==='ab'||s.st==='ok'?pc(s.real):'';
 return '<button type="button" class="mp-h mp-'+s.st+'" data-id="'+esc(x.id)+'" aria-label="'+esc(x.id+' '+x.assunto+': '+ST[s.st])+'"><span><b>'+esc(n)+'</b><small>'+lab+'</small></span></button>'}
function summary(R){
 const c={sq:0,sc:0,fm:0,ab:0,ok:0};
 BASE.forEach(x=>{c[(R.get(x.id)||empty()).st]++});
 return '<section class="card"><div class="eyebrow">Meta '+Math.round(100*META)+'% · por assunto</div><div class="mp-sum">'+['ab','fm','ok','sc','sq'].map(k=>'<div class="mp-sm"><i class="mp-dot mp-'+k+'"></i><b class="num">'+c[k]+'</b><span>'+ST[k]+'</span></div>').join('')+'</div><p class="compact muted">Abaixo da meta: taxa real das últimas '+NBAT+' baterias menor que '+Math.round(100*META)+'%. Em formação: ainda sem '+NBAT+' baterias, mostra a taxa da 1ª resposta.</p></section>'}
function groups(R){
 return DISC.map(d=>{
  const xs=BASE.filter(x=>x.disciplina===d),sts=xs.map(x=>(R.get(x.id)||empty()).st);
  const ab=sts.filter(s=>s==='ab').length,fm=sts.filter(s=>s==='fm').length,ok=sts.filter(s=>s==='ok').length,act=sts.some(s=>s!=='sq'&&s!=='sc');
  return '<details class="card mp-g"'+(act?' open':'')+'><summary><span class="mp-gn">'+esc(d)+'</span><span class="mp-gs">'+xs.length+' assuntos'+(ab?' · <b class="mp-r">'+ab+' abaixo</b>':'')+(fm?' · '+fm+' em formação':'')+(ok?' · '+ok+' na meta':'')+'</span></summary><div class="mp-grid">'+xs.map(x=>cell(x,R.get(x.id)||empty())).join('')+'</div></details>'}).join('')}
function detail(id,R){
 const x=TOPIC.get(id),s=R.get(id)||empty();
 const dg=top(s.dg),tg=top(s.tg);
 return '<section class="card mp-det" id="mp-det"><div class="row"><div class="eyebrow">'+esc(x.disciplina)+'</div><span class="mp-tag mp-'+s.st+'">'+ST[s.st]+'</span></div><h2 class="mp-dt"><span class="id">'+esc(x.id)+'</span> '+esc(x.assunto)+'</h2>'+
 '<div class="mp-stats"><div><b class="num">'+s.att+'</b><span>Tentativas</span></div><div><b class="num">'+s.err+'</b><span>Erros</span></div><div><b class="num">'+pc(s.first)+'</b><span>1ª resposta</span></div><div><b class="num">'+pc(s.real)+'</b><span>Real ('+Math.min(s.nb,NBAT)+'/'+NBAT+' baterias)</span></div><div><b class="num">'+s.rec+'</b><span>Em recuperação</span></div><div><b class="num">'+s.dom+'/'+s.tot+'</b><span>Dominadas</span></div></div>'+
 '<h3 class="mp-h3">Erros por diagnóstico</h3>'+(dg.length?dg.map(([k,v])=>'<div class="mp-l"><span>'+esc(k)+'</span><b class="num">'+v+'</b></div>').join(''):'<p class="compact muted">Sem erros registrados.</p>')+
 (tg.length?'<h3 class="mp-h3">Falso conhecimento por tema</h3>'+tg.map(([k,v])=>'<div class="mp-l"><span>'+esc(k)+'</span><b class="num">'+v+'</b></div>').join(''):'')+
 '<div class="file-actions" style="margin-top:14px"><a class="button primary" style="text-decoration:none;display:inline-flex;align-items:center" href="ostensivas.html?assunto='+encodeURIComponent(x.id)+'">Abrir no QO</a></div></section>'}
let R=null,sel=null;
function paint(){
 root.innerHTML='<div class="mp-head"><a class="mp-back" href="index.html" aria-label="Voltar ao Painel Geral">←</a><div><div class="eyebrow">Método Ostensivo · Base 179</div><h1 class="mp-title">Mapa de Erros</h1></div></div>'+summary(R)+(sel?detail(sel,R):'<p class="compact muted mp-hint">Toque num assunto para ver o detalhe.</p>')+groups(R);
 root.querySelectorAll('.mp-h').forEach(b=>b.onclick=()=>{sel=b.dataset.id;const open=[...root.querySelectorAll('details')].map(d=>d.open);paint();root.querySelectorAll('details').forEach((d,i)=>{d.open=open[i]});const e=document.getElementById('mp-det');if(e)e.scrollIntoView({behavior:'smooth',block:'start'})})}
async function load(){
 root.innerHTML='<p class="muted">Carregando mapa…</p>';
 try{
  const c=mk();
  const [qs,att,rec]=await Promise.all([questions(c),attempts(c),c.from('mo_recuperacao').select('question_id,pendente')]);
  R=compute(qs,att,rec.error?[]:(rec.data||[]));
  paint();
 }catch(err){root.innerHTML='<p class="muted">Mapa indisponível: '+esc(err&&err.message||err)+'</p><p><a href="index.html">Voltar ao Painel Geral</a></p>'}}
load();
})();
