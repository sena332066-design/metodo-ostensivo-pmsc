/* PVO / desempenho: precisão inicial, repetição, reforço, contra-ataque e retenção independentes. */
(function(g){
'use strict';
const META=95,TZ='America/Sao_Paulo';
const MODES={first:{label:'Precisão inicial',desc:'Primeira resposta de cada questão principal, sem contra-ataques.',target:true},repeat:{label:'Repetições',desc:'Novas respostas a questões principais já vistas, sem contra-ataques.'},ref:{label:'Reforço',desc:'Respostas do banco de reforço, sem contra-ataques.',target:true},ca:{label:'Contra-ataques',desc:'Contra-ataques do bloco (reteste), separados da primeira resposta, do TAC e da retenção espaçada.'},ret:{label:'Retenção',desc:'Respostas espaçadas D+1, D+3 e D+7, agrupadas pelo bloco de origem.'}};
const order=(a,b)=>Date.parse(a.t)-Date.parse(b.t)||String(a.id).localeCompare(String(b.id));
function build(at,qq,ret){
 const qmap=new Map(qq.map(q=>[q.id,q])),seen=new Set(),groups=Object.fromEntries(Object.keys(MODES).map(k=>[k,new Map()]));let excluded=0,legacyExcluded=0;
 function add(mode,id,t,sub,ok,diag,stage){
  if(typeof ok!=='boolean'||!Number.isFinite(Date.parse(t))||!id||!sub){excluded++;return}
  const m=groups[mode];let b=m.get(id);if(!b){b={id,t,rows:[]};m.set(id,b)}if(Date.parse(t)>Date.parse(b.t))b.t=t;
  b.rows.push({sub,ok,diag:typeof diag==='string'?diag.trim():'',stage});
 }
 for(const a of [...at].sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at)||String(a.block_id).localeCompare(String(b.block_id))||String(a.question_id).localeCompare(String(b.question_id))||Number(a.retest)-Number(b.retest))){
  const q=qmap.get(a.question_id);if(a.subject==='#008'&&(!q||q.curriculum!=='verbos-v1')){legacyExcluded++;continue}if(!q||q.subject!==a.subject||!['principal','reforco'].includes(q.banco)||typeof a.retest!=='boolean'||typeof a.ok!=='boolean'||!Number.isFinite(Date.parse(a.created_at))||!a.block_id){excluded++;continue}
  const mode=a.retest?'ca':q.banco==='reforco'?'ref':seen.has(a.question_id)?'repeat':'first';
  if(!a.retest&&q.banco==='principal')seen.add(a.question_id);
  add(mode,a.block_id,a.created_at,a.subject,a.ok,a.diag,null);
 }
 if(Array.isArray(ret))for(const a of ret){const q=qmap.get(a.source_id);if(!q||![1,3,7].includes(a.stage)){excluded++;continue}add('ret',a.origin_block,a.answered_at,q.subject,a.ok,'',a.stage)}
 return {groups:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,[...v.values()].sort(order)])),excluded,legacyExcluded,retAvailable:Array.isArray(ret)};
}
function series(data,mode,sub,n){
 return data.groups[mode].map(b=>({...b,rows:b.rows.filter(r=>sub==='all'||r.sub===sub)})).filter(b=>b.rows.length).map(b=>{const a=b.rows.filter(r=>r.ok).length;return {...b,a,n:b.rows.length,p:100*a/b.rows.length}}).slice(n?-n:0);
}
function total(rows){const a=rows.reduce((s,r)=>s+r.a,0),n=rows.reduce((s,r)=>s+r.n,0);return {a,n,e:n-a,p:n?100*a/n:null}}
function diagnose(rows){const m=new Map();let errors=0,known=0;for(const b of rows)for(const x of b.rows){if(x.ok)continue;errors++;if(x.diag){known++;m.set(x.diag,(m.get(x.diag)||0)+1)}}return {errors,known,unknown:errors-known,items:[...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))}}
function trend(rows){if(rows.length<6)return null;const a=total(rows.slice(-3)),b=total(rows.slice(-6,-3));return {delta:a.p-b.p,current:a,prior:b}}
const core={META,MODES,build,series,total,diagnose,trend};
if(typeof module==='object'&&module.exports){module.exports=core;return}
if(!g.supabase||!g.MO_CONFIG)return;
const cfg=g.MO_CONFIG,cl=g.MO_SESSION_CLIENT||(g.MO_SESSION_CLIENT=g.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{detectSessionInUrl:false}}));
const BASE=g.MO_BASE||[],st={mode:'first',sub:'all',n:10,sel:null,page:null};
const ACAO={'Falso conhecimento':'Compare a regra com a alternativa escolhida.','Confusão entre dispositivos':'Isole a diferença entre os dispositivos.','Troca de termo (pegadinha)':'Localize o termo que altera a regra.','Lacuna':'Recupere a regra sem consultar o texto.','Desatenção':'Confira o comando antes das alternativas.','Pressa':'Priorize a precisão antes da velocidade.'};
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[x]);
const fmt=(t,o)=>new Date(t).toLocaleString('pt-BR',Object.assign({timeZone:TZ},o));
const pct=v=>v===null?'—':v.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
const num=v=>v.toLocaleString('pt-BR',{maximumFractionDigits:1});
const color=(p,target)=>!target?'var(--mo-tech-text)':p>=95?'var(--green)':p>=80?'var(--mo-warm)':'var(--red)';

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

async function page(table,cols,ord,key){return allPages(o=>{let q=cl.from(table).select(cols,o);for(const k of ord)q=q.order(k,{ascending:true});return q},key)}
async function load(){
 const [at,qq,ret]=await Promise.all([page('mo_attempts','subject,block_id,ok,created_at,question_id,diag,retest',['created_at','block_id','question_id','retest'],r=>r.block_id+'|'+r.question_id+'|'+r.retest),page('mo_questions','id,subject,banco,curriculum',['id'],r=>r.id),page('mo_nc_retention_answers','source_id,origin_block,stage,ok,answered_at',['answered_at','source_id','origin_block','stage'],r=>r.source_id+'|'+r.origin_block+'|'+r.stage).catch(()=>null)]);
 return build(at,qq,ret);
}
const LIMIT=12;

// Animate only visible sections. Existing SMO profiles own the policy.
const motionQuery=g.matchMedia('(prefers-reduced-motion: reduce)');
function cineMode(){return document.hidden||motionQuery.matches?'off':g.MO_MOTION?.effective?.()||document.documentElement.dataset.smo||'immersive'}
let cineObserver=null;
function settleCine(){document.querySelectorAll('#oq .oqg-v2').forEach(b=>{b.dataset.cine=cineMode()});if(cineMode()==='off'||cineMode()==='minimal'){cineObserver?.disconnect();document.querySelectorAll('#oq .oqg-enter').forEach(e=>e.classList.remove('oqg-enter'))}}
g.addEventListener('mo:motion',settleCine);document.addEventListener('visibilitychange',settleCine);motionQuery.addEventListener?.('change',settleCine);
function stageCine(body,focus){
 body.dataset.cine=cineMode();cineObserver?.disconnect();if(['off','minimal'].includes(body.dataset.cine))return;
 // Selecting a single bar should not replay the whole dashboard.
 const selector=focus?.startsWith('[data-i=')?'.oqg-detail':'.oqg-tabs,.oqg-hero,.oqg-chart,.oqg-detail';
 const nodes=[...body.querySelectorAll(selector)];
 body.querySelectorAll('.oqg-tab,.oqg-chart button').forEach((e,i)=>e.style.setProperty('--seq',String(Math.min(i,11))));
 const enter=e=>{if(e.isConnected&&cineMode()!=='off'&&cineMode()!=='minimal')e.classList.add('oqg-enter')};
 if('IntersectionObserver'in g){cineObserver=new IntersectionObserver(es=>{for(const x of es)if(x.isIntersecting){cineObserver.unobserve(x.target);enter(x.target)}},{threshold:.08});nodes.forEach(e=>cineObserver.observe(e))}
 else nodes.forEach(enter);
 const details=body.querySelector('details');if(details)details.addEventListener('toggle',()=>{if(details.open)enter(details)});
}
function gauge(p,tone){
 const n=p===null?0:Math.max(0,Math.min(100,p));
 return '<svg class="oqg-gauge" viewBox="0 0 112 112" aria-hidden="true" style="color:'+tone+';--value:'+n+'"><circle cx="56" cy="56" r="49" fill="none" stroke="var(--mo-edge-hi)" stroke-width="1" stroke-dasharray="1 5"/><circle class="oqg-ring-bg" cx="56" cy="56" r="39" fill="none" stroke-width="7"/>'+(p===null?'':'<circle class="oqg-arc" cx="56" cy="56" r="39" pathLength="100" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="butt"/>')+'<g class="oqg-orbit" fill="none" stroke="var(--mo-warm)" stroke-width="1.4"><path d="M56 7a49 49 0 0 1 35 15M56 105a49 49 0 0 1-35-15"/><circle cx="56" cy="7" r="2" fill="var(--mo-warm)"/></g><circle cx="56" cy="56" r="24" fill="var(--mo-recess)" stroke="color-mix(in srgb,var(--mo-edge-hi) 40%,transparent)"/><path d="M42 56h7l4-10 6 20 4-10h7" fill="none" stroke="var(--mo-tech-text)" stroke-width="1.5" stroke-linejoin="round"/></svg>';
}

function render(body,data,focus){
 const m=MODES[st.mode],rows=series(data,st.mode,st.sub,st.n),sum=total(rows),d=diagnose(rows);
 const label=st.mode==='ret'?'grupos de origem':'baterias';
 const tab=Object.entries(MODES).map(([k,v])=>{const s=total(series(data,k,st.sub,st.n));return '<button type="button" class="oqg-tab" data-mode="'+k+'" aria-pressed="'+(k===st.mode)+'"><small>'+esc(v.label)+'</small><b>'+((k==='ret'&&!data.retAvailable)?'Indisponível':pct(s.p))+'</b><small>'+((k==='ret'&&!data.retAvailable)?'Falha de leitura':s.a+'/'+s.n+' respostas')+'</small></button>'}).join('');
 const opts='<option value="all">Todos os assuntos</option>'+BASE.map(x=>'<option value="'+esc(x.id)+'"'+(st.sub===x.id?' selected':'')+'>'+esc(x.id+' — '+x.assunto)+'</option>').join('');
 let h='<div class="oqg-controls"><div class="oqg-tabs" role="group" aria-label="Modalidade de desempenho">'+tab+'</div><div class="oqg-filters"><label>Período<select data-period><option value="10"'+(st.n===10?' selected':'')+'>Últimos 10 blocos</option><option value="0"'+(st.n===0?' selected':'')+'>Todos os blocos</option></select></label><label>Assunto<select data-sub>'+opts+'</select></label></div><p class="oqg-note">Cada modalidade tem sua própria amostra no período e assunto escolhidos.</p>'+(st.sub!=='all'?'<a class="oqg-link" href="index.html?aula='+encodeURIComponent(st.sub)+'">Ler aula '+esc(st.sub)+'</a>':'')+'</div>';
 const unavailable=st.mode==='ret'&&!data.retAvailable;
 h+='<div class="oqg-hero"><div class="oqg-hero-title"><h3>'+esc(m.label)+'</h3><span class="oqg-note">'+(unavailable?'Amostra indisponível':rows.length+' '+label)+'</span></div><div class="oqg-readout"><div><div class="oqg-number" style="color:'+color(sum.p??0,m.target&&sum.n>0)+'">'+pct(sum.p)+'</div><p class="oqg-note">'+esc(m.desc)+'</p></div>'+gauge(sum.p,color(sum.p??0,m.target&&sum.n>0))+'</div><div class="oqg-kpis"><div data-svo-tone="green"><small>Acertos</small><b>'+(unavailable?'—':sum.a)+'</b></div><div data-svo-tone="red"><small>Erros</small><b>'+(unavailable?'—':sum.e)+'</b></div><div><small>Respostas</small><b>'+(unavailable?'—':sum.n)+'</b></div></div>';
 if(m.target&&sum.n){h+='<div class="oqg-track" aria-hidden="true"><i style="width:'+sum.p+'%;background:'+color(sum.p,true)+'"></i><u style="left:95%"></u></div><p class="oqg-note">Meta 95% · '+(sum.p>=95?'atingida neste recorte':num(95-sum.p)+' p.p. abaixo da meta')+'</p>'}
 if(st.mode==='ret'&&sum.n){h+='<div class="oqg-stage">'+[1,3,7].map(s=>{const r=rows.flatMap(b=>b.rows).filter(x=>x.stage===s);return '<span>D+'+s+': '+r.filter(x=>x.ok).length+'/'+r.length+'</span>'}).join('')+'</div>'}
 h+='</div>';
 if(data.legacyExcluded)h+='<p class="oqg-note">Respostas do currículo anterior do #008, preservadas no patrimônio e fora das estatísticas vigentes: '+data.legacyExcluded+'.</p>';if(data.excluded)h+='<p class="oqg-note">Registros incompatíveis excluídos deste painel: '+data.excluded+'. Confira a integridade dos dados.</p>';
 if(unavailable||!rows.length){h+='<div class="oqg-part oqg-empty">'+(unavailable?'Não foi possível consultar a retenção. Nenhum resultado foi presumido. <button type="button" data-retry>Recarregar</button>':'Sem respostas nesta modalidade e neste filtro. O desempenho ainda não foi aferido.')+'</div>';body.innerHTML=h;wire(body,data,focus);return}
 const tr=trend(rows);
 h+='<div class="oqg-part oqg-section-head"><h3>Evolução por '+(st.mode==='ret'?'grupo':'bateria')+'</h3><span class="oqg-note">'+(m.target?'Linha: meta 95%':'Sem meta numérica neste indicador')+'</span></div>';
 h+='<p class="oqg-note">'+(tr?'Variação descritiva: '+(tr.delta>0?'+':'')+num(tr.delta)+' p.p. · 3 últimos vs. 3 anteriores ('+tr.current.a+'/'+tr.current.n+' vs. '+tr.prior.a+'/'+tr.prior.n+'). Não comprova tendência de aprendizagem.':'Amostra em formação · '+rows.length+'/6 blocos para comparar dois grupos de três.')+'</p>';
 if(st.sel===null||st.sel>=rows.length)st.sel=rows.length-1;
 if(st.page===null)st.page=Math.floor(st.sel/LIMIT);
 const lastPage=Math.floor((rows.length-1)/LIMIT);st.page=Math.max(0,Math.min(lastPage,st.page));
 const start=st.page*LIMIT,visible=rows.slice(start,start+LIMIT);
 if(lastPage)h+='<div class="oqg-nav"><button type="button" data-step="-1" '+(st.page===0?'disabled':'')+'>Anteriores</button><span class="oqg-note">'+(start+1)+'–'+(start+visible.length)+'/'+rows.length+'</span><button type="button" data-step="1" '+(st.page===lastPage?'disabled':'')+'>Próximos</button></div>';
 h+='<div class="oqg-chart-scroll" tabindex="0" aria-label="Gráfico de desempenho com rolagem horizontal"><div class="oqg-chart" style="--count:'+visible.length+'" role="group" aria-label="Selecionar bateria">'+visible.map((r,j)=>'<button type="button" data-i="'+(start+j)+'" aria-pressed="'+(st.sel===start+j)+'" aria-label="'+esc(fmt(r.t,{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+', '+r.a+' de '+r.n+' acertos')+'"><b>'+pct(r.p)+'</b><span class="oqg-bararea">'+(m.target?'<u></u>':'')+'<i style="--bar:'+r.p+'%;--bar-color:'+color(r.p,m.target)+';background:'+color(r.p,m.target)+'"></i></span><small>'+fmt(r.t,{day:'2-digit',month:'2-digit'})+'</small><small>'+r.a+'/'+r.n+'</small></button>').join('')+'</div></div>';
 const r=rows[st.sel],rd=diagnose([r]),subs=new Map();r.rows.forEach(x=>{const z=subs.get(x.sub)||{a:0,n:0};z.n++;z.a+=Number(x.ok);subs.set(x.sub,z)});
 h+='<div class="oqg-detail"><span class="oqg-note">'+(st.mode==='ret'?'Última resposta do grupo':'Bateria')+' · '+fmt(r.t,{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+'</span><strong>'+r.a+'/'+r.n+' acertos · '+pct(r.p)+'</strong><span class="oqg-note">'+(r.n-r.a)+' erros · '+[...subs].map(([k,v])=>esc(k)+': '+v.a+'/'+v.n).join(' · ')+'</span>';
 if(rd.errors&&st.mode!=='ret')h+='<span class="oqg-note">'+(st.mode==='ca'?'Classificação registrada: ':'Diagnóstico registrado: ')+rd.known+'/'+rd.errors+' erros'+(rd.items.length?' · '+rd.items.map(([k,v])=>esc(k)+' ×'+v).join(' · '):'')+(rd.unknown?' · sem diagnóstico ×'+rd.unknown:'')+'.</span>';
 h+='</div>';
 if(st.mode!=='ret'){h+='<details><summary>'+(st.mode==='ca'?'Classificações do contra-ataque':'Diagnósticos registrados')+' · '+d.known+'/'+d.errors+' erros</summary><div class="oqg-diagnosis"><p class="oqg-note">Percentuais sobre todos os erros do recorte. '+(st.mode==='ca'?'As categorias armazenadas no contra-ataque não constituem diagnóstico independente.':'Diagnósticos registrados não comprovam causalidade.')+'</p>'+[...d.items,...(d.unknown?[['Sem diagnóstico',d.unknown]]:[])].map(([k,v])=>'<div class="oqg-cause"><div><span>'+esc(k)+'</span><b>'+v+' · '+pct(100*v/d.errors)+'</b></div><i><span style="width:'+100*v/d.errors+'%"></span></i>'+(st.mode!=='ca'&&ACAO[k]?'<p class="oqg-note">'+esc(ACAO[k])+'</p>':'')+'</div>').join('')+(d.errors?'':'<p class="oqg-note">Nenhum erro registrado neste recorte.</p>')+'</div></details>'}
 body.innerHTML=h;wire(body,data,focus);
}
function wire(body,data,focus){
 stageCine(body,focus);
 const rerender=(sel)=>render(body,data,sel);
 body.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{st.mode=b.dataset.mode;st.sel=st.page=null;rerender('[data-mode="'+st.mode+'"]')});
 body.querySelector('[data-period]').onchange=e=>{st.n=+e.target.value;st.sel=st.page=null;rerender('[data-period]')};
 body.querySelector('[data-sub]').onchange=e=>{st.sub=e.target.value;st.sel=st.page=null;rerender('[data-sub]')};
 body.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{st.sel=+b.dataset.i;rerender('[data-i="'+st.sel+'"]')});
 body.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{st.page+=+b.dataset.step;const rows=series(data,st.mode,st.sub,st.n);st.sel=Math.min(rows.length-1,st.page*LIMIT);rerender('[data-i="'+st.sel+'"]')});
 const retry=body.querySelector('[data-retry]');if(retry)retry.onclick=()=>refresh(body);
 const scroll=body.querySelector('.oqg-chart-scroll'),selected=scroll?.querySelector('[aria-pressed="true"]');
 if(scroll&&selected){const a=scroll.getBoundingClientRect(),b=selected.getBoundingClientRect();scroll.scrollLeft+=b.left-a.left-(a.width-b.width)/2}
 if(focus){const el=body.querySelector(focus);if(el)el.focus({preventScroll:true})}
}
async function refresh(body){
 body.dataset.cine=cineMode();body.innerHTML='<div class="oqg-loading" role="status"><p class="oqg-note">Carregando indicadores…</p><i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i></div>';
 try{const data=await load();if(body.isConnected)render(body,data)}catch{if(body.isConnected){body.innerHTML='<p class="oqg-empty">Não foi possível carregar os indicadores. <button type="button" data-retry>Recarregar</button></p>';body.querySelector('[data-retry]').onclick=()=>refresh(body)}}
}
function scan(){
 const hs=[...document.querySelectorAll('#oq h2')],h=hs.find(x=>x.textContent==='Acerto por bloco'),sec=h&&h.closest('section');
 if(!sec)return;
 hs.forEach(x=>{if(['Meta de 95% por assunto','Erros por diagnóstico'].includes(x.textContent)){const c=x.closest('section');if(c)c.hidden=true}});
 sec.innerHTML='<h2>Desempenho e evolução</h2><div class="oqg-v2" data-svo></div>';refresh(sec.querySelector('.oqg-v2'));
}
g.addEventListener('pagehide',()=>cineObserver?.disconnect());
new MutationObserver(scan).observe(document.body,{childList:true,subtree:true});scan();
})(typeof window==='undefined'?globalThis:window);
