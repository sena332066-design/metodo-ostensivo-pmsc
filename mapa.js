/* Mapa de Erros. Somente leitura: mo_questions, mo_attempts e mo_recuperacao. Reforço < 79%, meta 95%. Tempo por questão: coluna secs. */
(function(){
'use strict';
const root=document.getElementById('mp');
if(!root||!window.supabase||!window.MO_CONFIG||!window.MO_BASE)return;
const META=0.95,REF=0.79,NBAT=10,NDIAS=14;
const BASE=window.MO_BASE,TOPIC=new Map(BASE.map(x=>[x.id,x]));
const DISC=[...new Set(BASE.map(x=>x.disciplina))];
const cSession=window.MO_SESSION_CLIENT||(window.MO_SESSION_CLIENT=window.supabase.createClient(window.MO_CONFIG.url,window.MO_CONFIG.publishableKey,{auth:{detectSessionInUrl:false}}));
function mk(){return cSession}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pc=v=>v===null||v===undefined?'—':Math.round(100*v)+'%';
const tf=v=>v===null||v===undefined?'—':v>=60?Math.floor(v/60)+'min '+String(Math.round(v%60)).padStart(2,'0')+'s':Math.round(v)+'s';
const ok_=r=>{if(r.error)throw r.error;return r.data};
const ST={sq:'Sem questões',sc:'Sem contato',fm:'Em formação',rf:'Reforço',cs:'Consolidação',ok:'Meta atingida'};
const band=v=>v===null?'sc':v<REF?'rf':v<META?'cs':'ok';
const sty=document.createElement('style');
sty.textContent='.mp-lc svg{touch-action:pan-y;-webkit-user-select:none;user-select:none;cursor:crosshair;outline:none}.mp-vl{fill:#F3F5F7;font-size:9px;font-weight:700;paint-order:stroke;stroke:#062731;stroke-width:3px;pointer-events:none}.mp-sl{stroke:#6CB9B9;stroke-opacity:.55;stroke-width:1;stroke-dasharray:3 3}.mp-sc{fill:#062731;stroke:#fff;stroke-width:2}.mp-rd{margin-top:8px;padding:10px 12px;border-left:3px solid #0F8B8D;border-radius:8px;background:#0B3C49;font-size:13px;line-height:1.5;min-height:44px}.mp-rd b{color:#6CB9B9}';
document.head.appendChild(sty);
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
async function attempts(c){return allPages(o=>c.from('mo_attempts').select('subject,question_id,block_id,ok,created_at,diag,tag,p_k,secs,belief,retest,chosen',o).order('created_at',{ascending:false}).order('block_id',{ascending:false}).order('question_id').order('retest'),r=>r.block_id+'|'+r.question_id+'|'+r.retest)}
async function questions(c){return allPages(o=>c.from('mo_questions').select('id,subject,banco',o).order('id'),r=>r.id)}
function compute(qs,att,rec){
 const pri=new Set(qs.filter(q=>q.banco==='principal').map(q=>q.id));
 const qsub=new Map(qs.map(q=>[q.id,q.subject]));
 const S=new Map();
 const get=id=>{let s=S.get(id);if(!s)S.set(id,s={tot:0,att:0,err:0,fa:0,fn:0,bl:new Map(),dg:{},tg:{},dom:0,last:new Map(),rec:0,ts:[],mic:[]});return s};
 qs.forEach(q=>{if(q.banco==='principal')get(q.subject).tot++});
 const seen=new Set();
 [...att].reverse().forEach(a=>{
  const s=get(a.subject),isP=pri.has(a.question_id),f=isP&&!seen.has(a.question_id);
  seen.add(a.question_id);s.last.set(a.question_id,a);s.att++;s.mic.push(a);
  if(a.secs>0)s.ts.push({ok:a.ok,t:a.secs});
  if(!a.ok){s.err++;if(a.diag){const k=window.MO_MIC.label(a);s.dg[k]=(s.dg[k]||0)+1};if(a.diag==='Falso conhecimento'&&a.tag)s.tg[a.tag]=(s.tg[a.tag]||0)+1}
  if(f){s.fn++;if(a.ok)s.fa++;
   let b=s.bl.get(a.block_id);if(!b)s.bl.set(a.block_id,b={a:0,n:0,t:a.created_at,id:a.block_id});
   b.n++;if(a.ok)b.a++;if(a.created_at>b.t)b.t=a.created_at}});
 rec.forEach(r=>{if(r.pendente){const id=qsub.get(r.question_id);if(id)get(id).rec++}});
 const acc=l=>{const n=l.reduce((q,b)=>q+b.n,0);return n?l.reduce((q,b)=>q+b.a,0)/n:null};
 const R=new Map();
 S.forEach((s,id)=>{
  s.last.forEach((a,qid)=>{if(pri.has(qid)&&a.ok&&a.p_k>=META&&a.diag==='Domínio')s.dom++});
  const bl=[...s.bl.values()].sort((x,y)=>y.t.localeCompare(x.t)||y.id.localeCompare(x.id));
  s.nb=bl.length;s.first=s.fn?s.fa/s.fn:null;s.real=bl.length>=NBAT?acc(bl.slice(0,NBAT)):null;
  s.st=s.att===0?(s.tot===0?'sq':'sc'):s.real===null?'fm':band(s.real);
  const n=s.ts.length;s.tm=n?s.ts.reduce((q,x)=>q+x.t,0)/n:null;s.fw=null;s.sr=null;
  if(n>=5){s.fw=s.ts.filter(x=>!x.ok&&x.t<0.5*s.tm).length;s.sr=s.ts.filter(x=>x.ok&&x.t>1.5*s.tm).length}
  R.set(id,s)});
 return R}
const empty=()=>({tot:0,att:0,err:0,fa:0,fn:0,nb:0,first:null,real:null,dg:{},tg:{},dom:0,rec:0,st:'sq',tm:null,fw:null,sr:null});
const top=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,5);
const p2=n=>String(n).padStart(2,'0');
const dkey=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const wd=d=>d.toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit'}).replace('.','');
function days(att){
 const m=new Map();
 att.forEach(a=>{const k=dkey(new Date(a.created_at));let o=m.get(k);if(!o)m.set(k,o={n:0,a:0,s:0});o.n++;if(a.ok)o.a++;if(a.secs>0)o.s+=a.secs});
 const t=new Date(),out=[];
 for(let i=NDIAS-1;i>=0;i--){const d=new Date(t.getFullYear(),t.getMonth(),t.getDate()-i),o=m.get(dkey(d))||{n:0,a:0,s:0};out.push({l:p2(d.getDate())+'/'+p2(d.getMonth()+1),dt:wd(d),n:o.n,a:o.a,s:o.s})}
 return out}
function lineChart(d,o){
 const W=320,H=150,L=38,Rr=10,T=16,B=22,w=W-L-Rr,h=H-T-B,n=d.length;
 const X=i=>L+(n<2?w/2:i*w/(n-1)),Y=v=>T+h-(v/o.max)*h;
 let g='',path='',st=false,dots='',xl='',lb='';const pts=[];
 o.ticks.forEach(t=>{g+='<line class="mp-gl" x1="'+L+'" x2="'+(W-Rr)+'" y1="'+Y(t).toFixed(1)+'" y2="'+Y(t).toFixed(1)+'"/><text class="mp-gt" x="'+(L-4)+'" y="'+(Y(t)+3).toFixed(1)+'" text-anchor="end">'+o.fmt(t)+'</text>'});
 (o.refs||[]).forEach(r=>{g+='<line class="mp-gr mp-gr-'+r.c+'" x1="'+L+'" x2="'+(W-Rr)+'" y1="'+Y(r.v).toFixed(1)+'" y2="'+Y(r.v).toFixed(1)+'"/>'});
 d.forEach((p,i)=>{
  const x=X(i),has=p.v!==null;
  pts.push({x:+x.toFixed(1),y:has?+Y(p.v).toFixed(1):null,t:p.tip,a:!!p.act});
  if(!has){st=false;return}
  path+=(st?' L':' M')+x.toFixed(1)+' '+Y(p.v).toFixed(1);st=true;
  dots+='<circle class="mp-dt2" cx="'+x.toFixed(1)+'" cy="'+Y(p.v).toFixed(1)+'" r="3"/>';
  if(p.lab){const y=Y(p.v),up=y-T>12,an=x<L+14?'start':x>W-Rr-14?'end':'middle';lb+='<text class="mp-vl" x="'+x.toFixed(1)+'" y="'+(up?y-7:y+14).toFixed(1)+'" text-anchor="'+an+'">'+esc(p.lab)+'</text>'}
 });
 [[0,'middle'],[Math.floor((n-1)/2),'middle'],[n-1,'end']].forEach(a=>{xl+='<text class="mp-gt" x="'+X(a[0]).toFixed(1)+'" y="'+(H-6)+'" text-anchor="'+a[1]+'">'+d[a[0]].l+'</text>'});
 const sel='<g class="mp-sel" pointer-events="none" opacity="0"><line class="mp-sl" y1="'+T+'" y2="'+(T+h)+'"/><circle class="mp-sc" r="6"/></g>';
 return '<div class="mp-lc" data-w="'+W+'" data-pts="'+esc(JSON.stringify(pts))+'"><svg viewBox="0 0 '+W+' '+H+'" class="mp-svg" role="img" tabindex="0" aria-label="'+esc(o.label+'. Toque ou arraste para ver cada dia.')+'">'+g+(path?'<path class="mp-ln" d="'+path.trim()+'"/>':'')+dots+lb+sel+xl+'</svg><div class="mp-rd" aria-live="polite"></div></div>'}
const pl=(n,s,p)=>n+' '+(n===1?s:p);
const shortT=s=>s>=60?Math.round(s/60)+'min':Math.round(s)+'s';
function chartPerDay(D){
 const mx=Math.max(5,...D.map(p=>p.n)),max=Math.ceil(mx/5)*5;
 const act=D.filter(p=>p.n>0),avg=act.length?act.reduce((q,p)=>q+p.n,0)/act.length:null;
 const pts=D.map(p=>({l:p.l,v:p.n,act:p.n>0,lab:p.n>0?String(p.n):'',tip:p.n>0?'<b>'+esc(p.dt)+'</b> · '+pl(p.n,'questão','questões')+' · '+pl(p.a,'acerto','acertos')+' · '+pl(p.n-p.a,'erro','erros')+' ('+Math.round(100*p.a/p.n)+'%)':'<b>'+esc(p.dt)+'</b> · sem questões neste dia'}));
 return '<section class="card mp-ch"><div class="eyebrow">Questões resolvidas · últimos '+NDIAS+' dias</div>'+lineChart(pts,{max:max,ticks:[0,max/2,max],fmt:v=>String(Math.round(v)),refs:avg===null?[]:[{v:avg,c:'avg'}],label:'Questões resolvidas por dia'})+'<p class="compact muted">'+(avg===null?'Sem tentativas no período.':'Linha tracejada: média dos dias com estudo ('+avg.toFixed(1).replace('.',',')+' questões).')+'</p></section>'}
function chartTime(D){
 const mx=Math.max(10,...D.map(p=>p.s/60)),max=Math.ceil(mx/10)*10;
 const act=D.filter(p=>p.s>0),tot=D.reduce((q,p)=>q+p.s,0);
 const pts=D.map(p=>({l:p.l,v:p.s/60,act:p.s>0,lab:p.s>0?shortT(p.s):'',tip:p.s>0?'<b>'+esc(p.dt)+'</b> · '+tf(p.s)+' somando o tempo de resposta · '+pl(p.n,'questão','questões')+' no dia':'<b>'+esc(p.dt)+'</b> · sem tempo registrado neste dia'}));
 return '<section class="card mp-ch"><div class="eyebrow">Tempo de estudo · últimos '+NDIAS+' dias</div>'+lineChart(pts,{max:max,ticks:[0,max/2,max],fmt:v=>Math.round(v)+'min',refs:[],label:'Tempo de estudo por dia'})+'<p class="compact muted">'+(act.length?'Soma do tempo de resposta das questões: '+tf(tot/act.length)+' por dia de estudo.':'Sem tempo registrado no período.')+'</p></section>'}
function chartAcc(D){
 const pts=D.map(p=>{const v=p.n?p.a/p.n:null;return {l:p.l,v:v===null?null:100*v,act:p.n>0,lab:v===null?'':Math.round(100*v)+'%',tip:v===null?'<b>'+esc(p.dt)+'</b> · sem questões neste dia':'<b>'+esc(p.dt)+'</b> · '+Math.round(100*v)+'% de acerto ('+p.a+' de '+p.n+') · faixa: '+ST[band(v)]}});
 return '<section class="card mp-ch"><div class="eyebrow">Taxa de acerto por dia</div>'+lineChart(pts,{max:100,ticks:[0,50,100],fmt:v=>v+'%',refs:[{v:REF*100,c:'rf'},{v:META*100,c:'ok'}],label:'Taxa de acerto por dia'})+'<p class="compact muted"><span class="mp-lg mp-lg-rf"></span>79% (reforço) · <span class="mp-lg mp-lg-ok"></span>95% (meta)</p></section>'}
function bindCharts(){
 root.querySelectorAll('.mp-lc').forEach(w=>{
  let pts;try{pts=JSON.parse(w.dataset.pts)}catch(e){return}
  const svg=w.querySelector('svg'),g=w.querySelector('.mp-sel'),ln=g.querySelector('line'),c=g.querySelector('circle'),rd=w.querySelector('.mp-rd'),W=+w.dataset.w;
  let cur=-1,down=false;
  const pick=i=>{i=Math.max(0,Math.min(pts.length-1,i));if(i===cur)return;cur=i;const p=pts[i];g.setAttribute('opacity','1');ln.setAttribute('x1',p.x);ln.setAttribute('x2',p.x);if(p.y===null)c.setAttribute('opacity','0');else{c.setAttribute('opacity','1');c.setAttribute('cx',p.x);c.setAttribute('cy',p.y)}rd.innerHTML=p.t};
  const at=e=>{const r=svg.getBoundingClientRect();if(!r.width)return cur;const vx=(e.clientX-r.left)*W/r.width;let b=0,bd=1e9;pts.forEach((p,i)=>{const dd=Math.abs(p.x-vx);if(dd<bd){bd=dd;b=i}});return b};
  svg.addEventListener('pointerdown',e=>{down=true;pick(at(e))});
  svg.addEventListener('pointermove',e=>{if(down||e.pointerType==='mouse')pick(at(e))});
  const up=()=>{down=false};
  svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',up);svg.addEventListener('pointerleave',up);
  svg.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){e.preventDefault();pick(cur-1)}else if(e.key==='ArrowRight'){e.preventDefault();pick(cur+1)}});
  let k=pts.length-1;for(let i=pts.length-1;i>=0;i--)if(pts[i].a){k=i;break}
  pick(k)})}
function ring(name,v){
 const C=2*Math.PI*26,b=band(v),off=v===null?C:C*(1-v);
 return '<div class="mp-rg"><svg viewBox="0 0 64 64" role="img" aria-label="'+esc(name+': '+pc(v))+'"><circle class="mp-rt" cx="32" cy="32" r="26"/><circle class="mp-rv mp-c-'+b+'" cx="32" cy="32" r="26" stroke-dasharray="'+C.toFixed(1)+'" stroke-dashoffset="'+off.toFixed(1)+'" transform="rotate(-90 32 32)"/><text x="32" y="36" text-anchor="middle" class="mp-rn">'+pc(v)+'</text></svg><span>'+esc(name)+'</span></div>'}
function rings(R){
 const A=new Map();
 R.forEach((s,id)=>{const t=TOPIC.get(id);if(!t)return;let o=A.get(t.disciplina);if(!o)A.set(t.disciplina,o={n:0,e:0});o.n+=s.att;o.e+=s.err});
 return '<section class="card mp-ch"><div class="eyebrow">Acerto geral por disciplina</div><div class="mp-rings">'+DISC.map(d=>{const o=A.get(d);return ring(d,o&&o.n?(o.n-o.e)/o.n:null)}).join('')+'</div></section>'}
function top5(R){
 const l=[...R.entries()].filter(([id,s])=>s.err>0&&TOPIC.has(id)).sort((a,b)=>b[1].err-a[1].err).slice(0,5);
 return '<section class="card mp-ch"><div class="eyebrow">Top 5 assuntos com mais erros</div>'+(l.length?l.map(([id,s])=>'<a class="mp-tp" href="ostensivas.html?assunto='+encodeURIComponent(id)+'"><span class="mp-tn">'+esc(id+' '+TOPIC.get(id).assunto)+'</span><span class="mp-tb"><i style="width:'+Math.round(100*s.err/s.att)+'%"></i></span><b class="num">'+s.err+' | '+s.att+'</b></a>').join(''):'<p class="compact muted">Sem erros registrados.</p>')+'</section>'}
function cell(x,s){
 const n=x.id.replace('#','');
 const lab=s.st==='fm'?pc(s.first):(s.st==='rf'||s.st==='cs'||s.st==='ok')?pc(s.real):s.st==='sc'?'S/C':'—';
 return '<button type="button" class="mp-h mp-'+s.st+'" data-id="'+esc(x.id)+'" aria-label="'+esc(x.id+' '+x.assunto+': '+ST[s.st])+'"><span><b>'+esc(n)+'</b><small>'+lab+'</small></span></button>'}
function summary(R){
 const c={sq:0,sc:0,fm:0,rf:0,cs:0,ok:0};
 BASE.forEach(x=>{c[(R.get(x.id)||empty()).st]++});
 return '<section class="card"><div class="eyebrow">Faixas por assunto · taxa real das últimas '+NBAT+' baterias</div><div class="mp-sum">'+['rf','cs','ok','fm','sc','sq'].map(k=>'<div class="mp-sm"><i class="mp-dot mp-'+k+'"></i><b class="num">'+c[k]+'</b><span>'+ST[k]+'</span></div>').join('')+'</div><p class="compact muted">— sem questões · S/C sem contato. Reforço: abaixo de '+Math.round(100*REF)+'%. Consolidação: de '+Math.round(100*REF)+'% a '+(Math.round(100*META)-1)+'%. Meta: '+Math.round(100*META)+'% ou mais. Em formação: ainda sem '+NBAT+' baterias, mostra a taxa da 1ª resposta.</p></section>'}
function groups(R){
 return DISC.map(d=>{
  const xs=BASE.filter(x=>x.disciplina===d),sts=xs.map(x=>(R.get(x.id)||empty()).st),k=s=>sts.filter(v=>v===s).length;
  const rf=k('rf'),cs=k('cs'),ok=k('ok'),fm=k('fm'),open=sts.some(s=>s!=='sq'&&s!=='sc');
  return '<details class="card mp-g"'+(open?' open':'')+'><summary><span class="mp-gn">'+esc(d)+'</span><span class="mp-gs">'+xs.length+' assuntos'+(rf?' · <b class="mp-r">'+rf+' reforço</b>':'')+(cs?' · '+cs+' consolidação':'')+(fm?' · '+fm+' em formação':'')+(ok?' · '+ok+' na meta':'')+'</span></summary><div class="mp-grid">'+xs.map(x=>cell(x,R.get(x.id)||empty())).join('')+'</div></details>'}).join('')}
function detail(id,R){
 const x=TOPIC.get(id),s=R.get(id)||empty();
 const dg=top(s.dg),tg=top(s.tg),cog=window.MO_MIC.aggregate(s.mic||[]);
 return '<section class="card mp-det" id="mp-det"><div class="row"><div class="eyebrow">'+esc(x.disciplina)+'</div><span class="mp-tag mp-'+s.st+'">'+ST[s.st]+'</span></div><h2 class="mp-dt"><span class="id">'+esc(x.id)+'</span> '+esc(x.assunto)+'</h2>'+
 '<div class="mp-stats"><div><b class="num">'+s.att+'</b><span>Tentativas</span></div><div><b class="num">'+s.err+'</b><span>Erros</span></div><div><b class="num">'+pc(s.first)+'</b><span>1ª resposta</span></div><div><b class="num">'+pc(s.real)+'</b><span>Real ('+Math.min(s.nb,NBAT)+'/'+NBAT+' baterias)</span></div><div><b class="num">'+s.rec+'</b><span>Em recuperação</span></div><div><b class="num">'+s.dom+'/'+s.tot+'</b><span>Estimativa heurística</span></div><div><b class="num">'+tf(s.tm)+'</b><span>Tempo médio</span></div><div><b class="num">'+(s.fw===null?'—':s.fw)+'</b><span>Rápido e errou</span></div><div><b class="num">'+(s.sr===null?'—':s.sr)+'</b><span>Demorou e acertou</span></div></div>'+
 (s.tm!==null?'<p class="compact muted">Rápido: menos de metade do tempo médio do assunto. Demorou: mais de 1,5 vez o tempo médio. Aparecem a partir de 5 respostas cronometradas.</p>':'')+
 '<h3 class="mp-h3">Confiança declarada · MIC V2</h3><p class="compact muted">'+cog.n+' respostas iniciais com investigação V2. Histórico anterior não reclassificado.</p>'+cog.levels.map((v,i)=>'<div class="mp-l"><span>'+esc(window.MO_MIC.confidence[i])+'</span><b>'+ (v.n?Math.round(100*v.a/v.n)+'% ('+v.a+'/'+v.n+')':'—')+'</b></div>').join('')+'<h3 class="mp-h3">Qualidade dos acertos</h3>'+Object.entries(cog.hits).map(([k,v])=>'<div class="mp-l"><span>'+esc(k)+'</span><b>'+v+'</b></div>').join('')+'<p class="compact muted">Transferência observada em outro item do mesmo tema: 1–2 dias '+cog.delayed.a1+'/'+cog.delayed.d1+'; ≥3 dias '+cog.delayed.a3+'/'+cog.delayed.d3+'. Não é reteste programado nem prova de retenção.</p><h3 class="mp-h3">Erros por diagnóstico</h3>'+(dg.length?dg.map(([k,v])=>'<div class="mp-l"><span>'+esc(k)+'</span><b class="num">'+v+'</b></div>').join(''):'<p class="compact muted">Sem erros registrados.</p>')+
 (tg.length?'<h3 class="mp-h3">Falso conhecimento por tema</h3>'+tg.map(([k,v])=>'<div class="mp-l"><span>'+esc(k)+'</span><b class="num">'+v+'</b></div>').join(''):'')+
 '<div class="file-actions" style="margin-top:14px"><a class="button primary" style="text-decoration:none;display:inline-flex;align-items:center" href="ostensivas.html?assunto='+encodeURIComponent(x.id)+'">Abrir no QO</a><a class="button" style="text-decoration:none;display:inline-flex;align-items:center" href="index.html?aula='+encodeURIComponent(x.id)+'">Ler aula</a></div></section>'}
let R=null,D=null,sel=null,all=[],catalog={},active='perfil';
let longQueue=[],longAnswers=[],longError='',busy=false,feedback=null,selectedTask=null,refreshing=false;
const modules={perfil:['Perfil Cognitivo','Evidências e comportamento'],mapa:['Mapa de Erros','Histórico e 179 assuntos'],seguranca:['Falsa Segurança','Confiança versus acerto'],dna:['DNA das Pegadinhas','Hipóteses dos distratores'],memoria:['Memória e Retenção','Recuperação e aferição tardia'],intervencoes:['Intervenções','Prioridades declaradas']};
const fraction=(a,n)=>n?Math.round(100*a/n)+'% · '+a+'/'+n:'Não aferido (0 respostas)';
const count=(n,title)=>'<div class="nc-stat"><b>'+esc(n)+'</b><span>'+esc(title)+'</span></div>';
const line=(a,b)=>'<div class="nc-line"><span>'+esc(a)+'</span><b>'+esc(b)+'</b></div>';
const list=o=>metricBars(Object.entries(o).sort((a,b)=>b[1]-a[1]));

const ncIcons={"perfil":"<path d=\"M7 10a5 5 0 0 1 10 0v3M4 12V10a8 8 0 0 1 16 0v4M10 10a2 2 0 0 1 4 0v5c0 2 1 4 2 5M7 13c0 4-1 6-2 7M10 14c0 3 0 5-1 7M19 16l1 3\"/>","mapa":"<path d=\"M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16\"/>","seguranca":"<circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"12\" r=\"5\"/><path d=\"M12 12l6-6M12 3v2M3 12h2M19 12h2\"/><circle cx=\"12\" cy=\"12\" r=\"1\"/>","dna":"<path d=\"M6 3c0 9 12 9 12 18M18 3c0 9-12 9-12 18M7 5h10M9 9h6M9 15h6M7 19h10\"/>","memoria":"<path d=\"M12 4v16M12 6C8 1 3 6 5 9c-4 2-3 7 0 8 0 4 5 5 7 1M12 6c4-5 9 0 7 3 4 2 3 7 0 8 0 4-5 5-7 1M6 10l3 2-2 4M18 10l-3 2 2 4\"/>","intervencoes":"<circle cx=\"12\" cy=\"12\" r=\"7\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/><path d=\"M12 2v4m0 12v4M2 12h4m12 0h4\"/>"};
const ncIcon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ncIcons[k]+'</svg>';
function neuralArt(){return '<svg class="nc-neural" viewBox="0 0 260 186" aria-hidden="true"><defs><radialGradient id="nc-halo"><stop stop-color="#0F8B8D" stop-opacity=".34"/><stop offset="1" stop-color="#0F8B8D" stop-opacity="0"/></radialGradient><linearGradient id="nc-brain" x2="1" y2="1"><stop stop-color="#9DD8D9"/><stop offset="1" stop-color="#0F8B8D"/></linearGradient></defs><circle cx="130" cy="93" r="88" fill="url(#nc-halo)"/><g class="nc-rings" fill="none" stroke="#43818B"><circle cx="130" cy="93" r="84" stroke="#6CB9B9" stroke-opacity=".5" stroke-dasharray="1 5"/><circle cx="130" cy="93" r="57" stroke="#9DD8D9" stroke-opacity=".24"/><path d="M46 93h10m148 0h10M130 9v9m0 150v9" stroke="#6CB9B9" stroke-opacity=".6"/><circle cx="130" cy="93" r="76" stroke-dasharray="2 7"/><circle cx="130" cy="93" r="66" stroke-dasharray="66 18 13 25"/><ellipse cx="130" cy="93" rx="98" ry="49" transform="rotate(-25 130 93)" opacity=".54"/><ellipse cx="130" cy="93" rx="98" ry="49" transform="rotate(35 130 93)" opacity=".44"/><path d="M130 17a76 76 0 0 1 60 29" stroke="#FFB74D" stroke-width="2"/><circle cx="190" cy="46" r="3" fill="#FFB74D" stroke="none"/></g><g stroke="#81C8C9" stroke-width="1.5" fill="#0B3C49"><path d="M128 49C115 31 95 38 89 51 73 51 66 65 71 77 54 88 66 107 76 111 71 126 86 139 99 137 106 151 124 145 128 132ZM132 49C145 31 165 38 171 51 187 51 194 65 189 77 206 88 194 107 184 111 189 126 174 139 161 137 154 151 136 145 132 132Z" fill="#0B3C49" fill-opacity=".8" stroke="url(#nc-brain)"/><g fill="none" stroke="#5AA1A6" stroke-width="1"><path d="M99 49l-9 21 19 12-23 13 13 24 20-13-10-24 13-17M99 119l12 20M90 70l-13 10M86 95l-10 16M119 106l9 15M161 49l9 21-19 12 23 13-13 24-20-13 10-24-13-17M161 119l-12 20M170 70l13 10M174 95l10 16M141 106l-9 15"/></g><g fill="none" stroke="#76B9BC" stroke-width=".65" opacity=".65"><path d="M80 62l10 8 9-21 23 16-13 17 19 11-9 13-8 33-12-20-23-8M180 62l-10 8-9-21-23 16 13 17-19 11 9 13 8 33 12-20 23-8M80 62l6 33 33 11M180 62l-6 33-33 11"/></g><g class="nc-nodes" fill="#BFE9E7" stroke="none"><circle cx="122" cy="65" r="1.8"/><circle cx="138" cy="65" r="1.8"/><circle cx="111" cy="139" r="1.5"/><circle cx="149" cy="139" r="1.5"/><circle cx="90" cy="70" r="2.7"/><circle cx="109" cy="82" r="3"/><circle cx="86" cy="95" r="2"/><circle cx="99" cy="119" r="2.8"/><circle cx="119" cy="106" r="2.5"/><circle cx="170" cy="70" r="2.7"/><circle cx="151" cy="82" r="3"/><circle cx="174" cy="95" r="2"/><circle cx="161" cy="119" r="2.8"/><circle cx="141" cy="106" r="2.5"/></g></g><g fill="#6CB9B9" opacity=".5"><circle cx="34" cy="64" r="1.5"/><circle cx="223" cy="116" r="1.5"/><circle cx="65" cy="28" r="1.2"/><circle cx="195" cy="157" r="1.2"/></g></svg>'}
function hubHeader(s){return '<div class="mp-head nc-head"><a class="mp-back" href="index.html" aria-label="Voltar ao Painel Geral">←</a><div class="nc-heading"><h1 class="mp-title">Núcleo Cognitivo</h1></div></div><section class="nc-core"><button type="button" id="nc-motion" class="nc-motion" aria-pressed="false" aria-label="Pausar movimento decorativo"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 5v14m6-14v14"/></svg></button><div class="nc-art">'+neuralArt()+'</div><div class="nc-intro"><div class="eyebrow">MIC V3 · INTELIGÊNCIA ADAPTATIVA</div><h2>Inteligência cognitiva</h2><p>'+ (s.v3?'Dados homologados.':'Aguardando evidências de novas respostas.')+'</p><div class="nc-core-data"><span><b>'+esc(s.mic)+'</b> investigadas</span><span><b>'+esc(s.v3)+'</b> capturas</span></div></div></section><nav class="nc-tabs" aria-label="Módulos cognitivos">'+Object.entries(modules).map(([k,v])=>'<button type="button" data-nc="'+k+'" aria-pressed="'+(active===k)+'">'+ncIcon(k)+'<span><b>'+v[0]+'</b><small>'+v[1]+'</small></span></button>').join('')+'</nav>'}
function metricBars(entries){const max=Math.max(0,...entries.map(x=>x[1]));return max?'<div class="nc-bars">'+entries.map(([k,v])=>'<div class="nc-bar"><div><span>'+esc(k)+'</span><b>'+esc(v)+'</b></div><span class="nc-track" aria-hidden="true"><i style="width:'+Math.max(0,Math.min(100,100*v/max))+'%"></i></span></div>').join('')+'<p class="compact muted">Barras relativas à maior contagem desta seção; valores absolutos indicados.</p></div>':'<p class="muted nc-empty">Sem evidências nesta dimensão.</p>'}
function ncNote(title,body){return '<details class="nc-note"><summary>'+esc(title)+'</summary><p>'+esc(body)+'</p></details>'}
function ncRatio(label,a,n){const valid=Number.isFinite(a)&&Number.isFinite(n)&&n>0,p=valid?Math.max(0,Math.min(100,100*a/n)):null;return '<div class="nc-ratio"><span>'+esc(label)+'</span><strong>'+ (valid?Math.round(p)+'%':'—')+'</strong><small>'+ (valid?esc(a+'/'+n+' respostas'):'Sem amostra')+'</small>'+(valid?'<div class="nc-track" aria-hidden="true"><i style="width:'+p+'%"></i></div>':'')+'</div>'}
function ncStages(stages){return '<div class="nc-stage-grid">'+[1,3,7].map(k=>{const v=stages[k];return '<div class="nc-stage"><span class="nc-day">D+'+k+'</span>'+ncRatio(k===7?'Seletivo':'Reteste',v.a,v.n)+'</div>'}).join('')+'</div>'}
function confidenceBars(levels){const total=levels.reduce((n,v)=>n+v.n,0);return '<div class="nc-calibration">'+(!total?'<p class="nc-empty">Sem amostra de confiança. Os cinco níveis estão disponíveis para futuras respostas.</p>':'')+'<div class="nc-bars">'+levels.map((v,i)=>'<div class="nc-bar"><div><span><small class="nc-ordinal">'+(i+1)+'</small> '+esc(window.MO_MIC.confidence[i])+'</span><b>'+ (v.n?esc(fraction(v.a,v.n)):'—')+'</b></div>'+(v.n?'<span class="nc-track" aria-hidden="true"><i style="width:'+Math.max(0,Math.min(100,100*v.a/v.n))+'%"></i></span>':'<span class="nc-empty-track" aria-hidden="true"></span>')+'</div>').join('')+'</div></div>'}
let ncPaused=false;try{ncPaused=localStorage.getItem('mo.nc.motion')==='off'}catch{}
let ncObserver=null;
function bindNcMotion(){if(ncObserver)ncObserver.disconnect();const art=root.querySelector('.nc-art'),button=root.querySelector('#nc-motion');if(!art||!button)return;
 const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const sync=()=>{const paused=ncPaused||reduced;art.classList.toggle('nc-paused',paused);button.setAttribute('aria-pressed',String(paused));button.setAttribute('aria-label',paused?'Ativar movimento decorativo':'Pausar movimento decorativo');button.title=reduced?'Movimento reduzido pelo dispositivo':paused?'Ativar movimento':'Pausar movimento';button.disabled=reduced;button.innerHTML=paused?'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m9 5 11 7-11 7Z"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 5v14m6-14v14"/></svg>'};
 sync();button.onclick=()=>{ncPaused=!ncPaused;try{localStorage.setItem('mo.nc.motion',ncPaused?'off':'on')}catch{}sync()};
 if(typeof IntersectionObserver==='function'){ncObserver=new IntersectionObserver(es=>{for(const e of es)art.classList.toggle('nc-offscreen',!e.isIntersecting)});ncObserver.observe(art)}
 art.classList.toggle('nc-hidden',typeof document.hidden==='boolean'&&document.hidden);
}
if(typeof document.addEventListener==='function')document.addEventListener('visibilitychange',()=>{const art=root.querySelector('.nc-art');if(art)art.classList.toggle('nc-hidden',document.hidden)});
function panel(s){
 const longitudinal=window.MO_NCL.summarize(longQueue,longAnswers),sample=window.MO_NCL.firstExposure(all),est=window.MO_NCL.estimate(sample.a,sample.n),estText=est?line('Precisão posterior Beta(1,1) · primeira exposição',Math.round(est.mean*1000)/10+'%')+line('Intervalo de Wilson 95% da precisão observada',Math.round(est.lo*100)+'%–'+Math.round(est.hi*100)+'%')+'<p class="compact muted">Estimativa de acerto, não de domínio; prior uniforme. Intervalo frequentista, não intervalo credível. Amostra '+est.a+'/'+est.n+' primeiras respostas a itens distintos. A hipótese de independência é aproximada; não é prognóstico de prova.</p>':'<p class="muted">Precisão ainda não aferida.</p>';
 const tac=window.MO_TAC.summarize(all),tacLine=line('Aferição TAC (imediata, item distinto)',fraction(tac.a,tac.n))+line('Aferições puladas',tac.skip)+line('Vínculos não verificáveis',tac.invalid);
 if(active==='perfil')return '<section class="card nc-panel"><h2>Perfil Cognitivo</h2><div class="nc-grid">'+count(s.primary,'Respostas iniciais')+count(fraction(s.correct,s.primary),'Precisão observada')+count(s.mic,'Diagnósticos MIC')+count(s.v3,'Capturas comportamentais')+'</div><p class="compact muted">'+s.legacy+' respostas históricas sem investigação MIC V2. Nenhuma causa nova atribuída retroativamente.</p><h3>Precisão e incerteza</h3>'+ (est?'<div class="nc-ratio-grid nc-single">'+ncRatio('Primeiras respostas a itens distintos',sample.a,sample.n)+'</div>':'')+estText+'<h3>Raciocínio observado</h3>'+line('Questões com mudança de alternativa',s.moves.changed+' / '+s.moves.n)+line('Mudança de errada para certa',s.moves.good)+line('Mudança de certa para errada',s.moves.bad)+line('Mudança sem alterar o resultado',s.moves.neutral)+line('Saldo das mudanças',s.moves.good-s.moves.bad)+line('Eliminou a correta ao menos uma vez',s.moves.cutCorrect+' / '+s.moves.cut+' com eliminação')+'<p class="compact muted">Contagens descrevem ações, não suas causas. Sem escala arbitrária de competência.</p><h3>Triangulação das evidências</h3>'+list(s.triCounts)+'<p class="compact muted">Compatibilidade não comprova a causa. O TAC mede a resposta a outro item, não a causa psicológica.</p><h3>Aferição objetiva imediata</h3>'+tacLine+'<p class="compact muted">TAC #007: 90 itens de contraste, um por questão regular. Retenção programada: 30 casos B01–B30. Não compõe a precisão regular.</p><h3>Causas declaradas</h3>'+list(s.a.causes)+'<h3>Natureza dos acertos</h3>'+list(s.a.hits)+'</section>';
 if(active==='seguranca')return '<section class="card nc-panel"><h2>Falsa Segurança</h2>'+'<div class="nc-ratio-grid">'+ncRatio('Erros com confiança alta',s.conf.high.bad,s.conf.high.n)+ncRatio('Acertos com confiança baixa',s.conf.low.good,s.conf.low.n)+'</div>'+'<h3>Calibração ordinal</h3>'+confidenceBars(s.a.levels)+ncNote('Como interpretar a confiança','Confiança 4–5: alta; 1–2: baixa. Erro confiante não comprova crença equivocada. Não há probabilidade calibrada.')+'</section>';
 if(active==='dna')return '<section class="card nc-panel"><h2>DNA das Pegadinhas</h2><div class="nc-grid">'+count(Object.keys(catalog).length,'Questões #007 catalogadas')+count(Object.values(catalog).reduce((n,c)=>n+c.d.filter(Boolean).length,0),'Distratores mapeados')+'</div><div class="nc-ratio-grid nc-single">'+ncRatio('Erros V3 com hipótese catalogada',s.coverage.cataloguedWrong,s.coverage.wrong)+'</div>'+ncNote('Critérios do catálogo','#007: 90 questões. Só cruza um erro com a versão correspondente da questão. Combinações de assertivas e comandos de alternativa incorreta são ambíguos. Hipóteses derivadas das justificativas editoriais, não causas comprovadas.')+list(s.traps)+'<h3>Evidências por tentativa</h3>'+ (s.triRows.filter(x=>x.t.hypothesis).length?s.triRows.filter(x=>x.t.hypothesis).slice(0,30).map(({row,t})=>'<details class="nc-target"><summary>'+esc(row.subject+' · '+t.label)+'</summary><p>'+esc(t.declared)+'</p><p>'+esc(t.hypothesis.text)+'</p><p>'+esc(t.events.join(' · ')||'Sem comportamento relevante registrado.')+'</p><p>'+esc(t.behavior||'')+'</p><p>'+esc(t.notes.join(' '))+'</p></details>').join(''):'<p class="muted">Sem tentativas compatíveis com o catálogo.</p>')+'<p class="compact muted">Até 30 tentativas recentes. A hipótese editorial continua independente do resultado TAC.</p></section>';
 if(active==='memoria'||active==='intervencoes'){
 if(longError)return '<section class="card nc-panel"><h2>Agenda cognitiva</h2><p role="alert">Não foi possível consultar os resultados tardios: '+esc(longError)+'</p><p>Os registros não foram substituídos por zeros. Reabra o Núcleo Cognitivo para consultar novamente.</p></section>';
 const q=selectedTask&&longitudinal.eligible.find(x=>x.source_id===selectedTask.source_id&&x.origin_block===selectedTask.origin_block&&x.stage===selectedTask.stage);
 const names={N0:'Não aferido',N1:'Vulnerável',N2:'Recuperado em aferição imediata',N3:'Retido em aferição tardia',N4:'Estável no protocolo piloto'};
 const labels=['Falso','Verdadeiro','Não tenho certeza'];
 const dueList=longitudinal.eligible.slice(0,8).map((x,i)=>'<div class="nc-target"><b>'+esc(x.subject+' · '+x.tag)+'</b><p>D+'+x.stage+' · '+esc(names[x.level])+'</p><button type="button" data-long="'+i+'" class="primary">Aferir conhecimento</button></div>').join('');
 const task=q?'<div class="nc-target nc-long-task"><h3>D+'+q.stage+' · '+esc(q.tag)+'</h3><p>'+esc(q.stem)+'</p><fieldset><legend>Marque uma resposta</legend>'+labels.map((t,i)=>'<label class="oq-opt"><input type="radio" name="nc-answer" value="'+i+'"> '+t+'</label>').join('')+'</fieldset><p id="nc-msg" role="status"></p><button type="button" id="nc-submit" class="primary">Confirmar aferição</button><button type="button" id="nc-cancel">Voltar</button></div>':'';
 const fb=feedback?'<div class="nc-target" role="status"><b>'+esc(feedback.ok?'Acerto na aferição':'Resposta não correta')+'</b><p>Gabarito: '+labels[feedback.gab]+'. '+esc(feedback.comment)+'</p><p>'+esc(feedback.art)+'</p><button type="button" id="nc-dismiss">Continuar</button></div>':'';
 const stats=ncStages(longitudinal.stages);
 const levels='<div class="nc-level-grid">'+Object.entries(longitudinal.levels).filter(([k])=>k!=='N0').map(([k,v])=>'<div class="nc-level"><b>'+k+'</b><strong>'+esc(v)+'</strong><small>'+esc(names[k])+'</small></div>').join('')+'</div>';
 return '<section class="card nc-panel"><h2>'+(active==='memoria'?'Memória e Retenção':'Intervenções')+'</h2>'+ (longError?'<p role="alert">Agenda indisponível: '+esc(longError)+'</p>':'')+line('Pendências prontas',longitudinal.eligible.length)+line('Aferições tardias registradas',longAnswers.length)+line('Sem certeza (não acertos)',longAnswers.filter(x=>x.chosen===2).length)+'<p class="compact muted">Até três aferições por dia, separadas da contabilidade. D+1/D+3 e D+7 seletivo; intervalo mínimo respeitado pelo servidor.</p>'+fb+task+(!q&&!feedback?(dueList||'<p class="muted">Nenhuma aferição disponível agora.</p>'):'')+'<h3>Estado das vulnerabilidades</h3>'+levels+line('N0 · sem aferição longitudinal no piloto',Math.max(0,30-longQueue.length))+line('Novas vulnerabilidades após uso da série anterior',longitudinal.exhausted)+line('Falhas após recuperação observada',longitudinal.reassessed?longQueue.reduce((n,x)=>n+(x.at1&&x.recovered&&!x.ok1?1:0)+(x.at3&&x.ok1&&!x.ok3?1:0)+(x.at7&&x.ok3&&!x.ok7?1:0),0)+'/'+longitudinal.reassessed:'Não aferido')+'<h3>Precisão tardia</h3>'+stats+'<h3>Recuperação imediata</h3>'+'<div class="nc-ratio-grid">'+ncRatio('Contra-ataque',s.retest.a,s.retest.n)+ncRatio('Aferição TAC (item distinto)',tac.a,tac.n)+'</div>'+line('Aferições puladas',tac.skip)+line('Vínculos não verificáveis',tac.invalid)+'<details class="nc-note"><summary>Como interpretar a retenção</summary><p>N4 exige dois acertos tardios em itens distintos; é estabilidade no protocolo piloto, não domínio absoluto. Item usado não é reaplicado como inédito. A nova vulnerabilidade sem itens inéditos permanece aberta.</p></details><h3>Agenda por microconceito</h3>'+ (longQueue.length?longQueue.map(x=>'<div class="nc-target"><b>'+esc(x.subject+' · '+x.tag)+'</b><p>'+esc(x.level+' · '+(x.exhausted?'Sem nova série inédita completa':x.stage?'D+'+x.stage+' · '+new Date(x.due_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'Protocolo encerrado'))+'</p></div>').join(''):'<p class="muted">Sem vulnerabilidades MIC elegíveis no piloto.</p>')+'<h3>Orientação pedagógica</h3>'+ (s.targets.length?s.targets.map(x=>'<div class="nc-target"><b>'+esc(x.id+' · '+(TOPIC.get(x.id)?.assunto||''))+'</b><p>'+esc(x.action)+'</p><a class="button" href="ostensivas.html?assunto='+encodeURIComponent(x.id)+'">Abrir questões</a></div>').join(''):'<p>Sem orientações novas a partir de evidências MIC.</p>')+'</section>'
 }
 return summary(R)+(sel?detail(sel,R):'<p class="compact muted mp-hint">Toque num assunto para ver o detalhe.</p>')+groups(R)+'<h2 class="mp-sec">Evolução</h2>'+chartPerDay(D)+chartTime(D)+chartAcc(D)+rings(R)+top5(R)
}
async function refreshLong(){try{const c=mk();const [q,a]=await Promise.all([allPages(o=>c.from('mo_nc_retention_queue').select('*',o).order('source_id'),r=>r.source_id),allPages(o=>c.from('mo_nc_retention_answers').select('source_id,origin_block,stage,chosen,ok,answered_at',o).order('source_id').order('stage'),r=>r.source_id+'|'+r.stage)]);longQueue=q;longAnswers=a;longError=''}catch(e){longError=e.message||String(e);longQueue=[];longAnswers=[]}}
function paint(){
 const s=window.MO_NC.summarize(all,catalog);
 root.innerHTML=hubHeader(s)+'<div id="nc-content">'+panel(s)+'</div>';bindNcMotion();
 root.querySelectorAll('[data-nc]').forEach(b=>b.onclick=async()=>{if(busy||refreshing||!Object.hasOwn(modules,b.dataset.nc))return;active=b.dataset.nc;selectedTask=null;feedback=null;if(active==='memoria'||active==='intervencoes'){refreshing=true;try{await refreshLong()}finally{refreshing=false}}paint();root.querySelector('[data-nc="'+active+'"]')?.focus()});
 if(active==='memoria'||active==='intervencoes'){const due=window.MO_NCL.summarize(longQueue,longAnswers).eligible;root.querySelectorAll('[data-long]').forEach(b=>b.onclick=()=>{if(busy)return;selectedTask=due[Number(b.dataset.long)];feedback=null;paint()});const cancel=document.getElementById('nc-cancel'),dismiss=document.getElementById('nc-dismiss'),submit=document.getElementById('nc-submit');if(cancel)cancel.onclick=()=>{if(!busy){selectedTask=null;paint()}};if(dismiss)dismiss.onclick=()=>{feedback=null;paint()};if(submit)submit.onclick=async()=>{if(busy||!selectedTask)return;const checked=root.querySelector('input[name=nc-answer]:checked'),msg=document.getElementById('nc-msg');if(!checked){msg.textContent='Marque uma resposta.';return}const task=selectedTask;busy=true;submit.disabled=true;try{const r=await mk().rpc('mo_nc_answer',{p_source:task.source_id,p_origin:task.origin_block,p_stage:task.stage,p_chosen:Number(checked.value)});feedback=ok_(r);selectedTask=null;await refreshLong();paint()}catch(e){msg.textContent=e.message||String(e);submit.disabled=false}finally{busy=false}}}
 if(active==='mapa'){bindCharts();root.querySelectorAll('.mp-h').forEach(b=>b.onclick=()=>{sel=b.dataset.id;const open=[...root.querySelectorAll('details')].map(d=>d.open);paint();root.querySelectorAll('details').forEach((d,i)=>{d.open=open[i]});const e=document.getElementById('mp-det');if(e)e.scrollIntoView({behavior:'auto',block:'start'})})}
}
async function load(){
 root.innerHTML='<p class="muted">Carregando Núcleo Cognitivo…</p>';
 try{
  const c=mk();const session=await c.auth.getSession();if(session.error||!session.data.session)throw Error('Entre no painel para usar o Núcleo Cognitivo.');
  const [qs,att,rec]=await Promise.all([questions(c),attempts(c),allPages(o=>c.from('mo_recuperacao').select('question_id,pendente',o).order('question_id'),r=>r.question_id)]);
  all=att;catalog=window.MO_NC_CATALOG||{};const primary=att.filter(a=>!a.retest);R=compute(qs,primary,rec);D=days(primary);const requested=new URLSearchParams(location.search).get('modulo');if(Object.hasOwn(modules,requested))active=requested;
  await refreshLong();paint();
 }catch(err){root.innerHTML='<p class="muted">Núcleo Cognitivo indisponível: '+esc(err&&err.message||err)+'</p><p><a href="index.html">Voltar ao Painel Geral</a></p>'}}
load();
})();
