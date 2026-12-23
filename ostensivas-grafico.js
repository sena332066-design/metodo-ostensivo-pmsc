'use strict';
(()=>{
const cfg=window.MO_CONFIG;if(!window.supabase||!cfg)return;
const cl=window.MO_SESSION_CLIENT||(window.MO_SESSION_CLIENT=window.supabase.createClient(window.MO_CONFIG.url,window.MO_CONFIG.publishableKey,{auth:{detectSessionInUrl:false}}));
const META=95,TZ='America/Sao_Paulo',BASE=window.MO_BASE||[];
const ACAO={'Falso conhecimento':'Prioridade máxima: abra o artigo e escreva em 1 frase a diferença entre o trecho e a alternativa que você marcou.','Confusão entre dispositivos':'Monte uma tabela de 2 colunas com os dois artigos, só com o que muda.','Troca de termo (pegadinha)':'Grife no artigo o número, o prazo, a autoridade ou a palavra trocada.','Lacuna':'Releia o dispositivo e escreva a regra em 1 frase sem olhar.','Desatenção':'Sublinhe o comando (EXCETO, INCORRETA, NÃO) antes de ler as alternativas.'};
const esc=s=>{const d=document.createElement('div');d.textContent=String(s??'');return d.innerHTML.replace(/'/g,'&#39;').replace(/"/g,'&quot;')};
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const st={sub:'all',n:10,sel:null,q:''};
let blocks=[],lastQ=new Map(),qs=[],has=new Set();
const css=`.oqg-search{margin:10px 0}.oqg-search input{width:100%;box-sizing:border-box;min-height:44px;padding:8px 12px;border-radius:10px;border:1px solid #43818B;background:#062731;color:#fff;font:inherit;font-size:15px}.oqg-res{display:block;width:100%;text-align:left;margin-top:6px;padding:10px 12px;min-height:44px;border-radius:10px;border:1px solid #43818B;background:#0B3C49;color:#F3F5F7;font:inherit;font-size:13px}.oqg-res b{color:#FFB74D;margin-right:6px}.oqg-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.oqg-chip{min-height:36px;padding:6px 12px;border-radius:18px;border:1px solid #43818B;background:#0B3C49;color:#F3F5F7;font:inherit;font-size:13px}.oqg-chip.on{background:#F57C00;color:#062731;border-color:#FFB74D;font-weight:700}.oqg-big{margin:10px 0 4px;display:flex;align-items:baseline;gap:10px}.oqg-big b{font-size:44px;line-height:1}.oqg-big span{font-size:13px;color:#BED0D5}.oqg-prog{position:relative;height:12px;border-radius:6px;background:#285865;margin:8px 0;overflow:visible}.oqg-prog i{display:block;height:100%;border-radius:6px}.oqg-prog u{position:absolute;top:-4px;width:2px;height:20px;background:#FFB74D}.oqg-sub{margin:14px 0 4px;padding:12px;border:1px solid #43818B;border-radius:10px;background:#062731}.oqg-sub .t{font-size:14px}.oqg-sub .t b{color:#FFB74D}.oqg-sub .v{display:flex;align-items:baseline;gap:10px;margin:6px 0}.oqg-sub .v b{font-size:30px;line-height:1}.oqg-svg{width:100%;height:auto;display:block;touch-action:manipulation}.oqg-svg rect[data-i]{cursor:pointer}.oqg-leg{display:flex;flex-wrap:wrap;gap:12px;font-size:11px;color:#BED0D5;margin:6px 0}.oqg-leg i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:4px;vertical-align:-1px}.oqg-leg i.dash{height:0;border-top:2px dashed #FFB74D;border-radius:0;width:14px}.oqg-det{margin-top:8px;padding:10px 12px;border-left:5px solid;border-radius:8px;background:#0B3C49;font-size:13px;line-height:1.5}.oqg-h3{margin:18px 0 6px;font-size:16px}.oqg-cz{padding:10px 12px;margin:6px 0;border-radius:8px;background:#0B3C49;font-size:13px;line-height:1.5}.oqg-cz b{font-size:14px}`;
const sty=document.createElement('style');sty.textContent=css;document.head.appendChild(sty);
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
async function page(table,cols,order){return allPages(o=>{let q=cl.from(table).select(cols,o).order(order,{ascending:true});if(table==='mo_attempts')q=q.order('block_id').order('question_id').order('retest');return q},r=>table==='mo_attempts'?r.block_id+'|'+r.question_id+'|'+r.retest:r.id)}
async function load(){
 const [at,qq]=await Promise.all([page('mo_attempts','subject,block_id,ok,created_at,question_id,p_k,diag,retest','created_at'),page('mo_questions','id,subject,banco','id')]);
 qs=qq.filter(q=>q.banco==='principal');
 const qb=new Map(qq.map(q=>[q.id,q.banco])),seen=new Set();
 const m=new Map();lastQ=new Map();has=new Set();
 at.forEach(a=>{
  if(a.retest){const rb=m.get(a.block_id);if(rb){const rs=rb.subs[a.subject]||(rb.subs[a.subject]={a:0,n:0});rs.n++;if(a.ok)rs.a++}return}
  has.add(a.subject);lastQ.set(a.question_id,a);
  let b=m.get(a.block_id);if(!b)m.set(a.block_id,b={t:a.created_at,id:a.block_id,subs:{},dg:{},norm:false});if(a.created_at>b.t)b.t=a.created_at;
  if(!seen.has(a.question_id)){seen.add(a.question_id);if(qb.get(a.question_id)==='principal')b.norm=true}
  const s=b.subs[a.subject]||(b.subs[a.subject]={a:0,n:0});s.n++;if(a.ok)s.a++;
  if(!a.ok&&a.diag){const d=b.dg[a.subject]||(b.dg[a.subject]={});d[a.diag]=(d[a.diag]||0)+1}});
 blocks=[...m.values()].sort((x,y)=>x.t.localeCompare(y.t)||x.id.localeCompare(y.id))}
function series(sub,n){
 const rows=[];
 blocks.filter(b=>b.norm).forEach(b=>{let a=0,c=0;const dg={};
  const ks=sub==='all'?Object.keys(b.subs):(b.subs[sub]?[sub]:[]);
  ks.forEach(k=>{a+=b.subs[k].a;c+=b.subs[k].n;const d=b.dg[k]||{};for(const x in d)dg[x]=(dg[x]||0)+d[x]});
  if(c)rows.push({t:b.t,a,n:c,p:100*a/c,subs:b.subs,dg})});
 return n?rows.slice(-n):rows}
const sum=rows=>[rows.reduce((s,r)=>s+r.a,0),rows.reduce((s,r)=>s+r.n,0)];
const col=p=>p>=META?'#2ecc71':p>=80?'#ffc400':'#ff4d4f';
const fmt=(t,o)=>new Date(t).toLocaleString('pt-BR',Object.assign({timeZone:TZ},o));
const nameOf=id=>{const t=BASE.find(x=>x.id===id);return t?t.assunto:''};
function res(q){
 if(!q)return '';
 const nq=norm(q),l=BASE.filter(x=>norm(x.id+' '+x.assunto).includes(nq)).slice(0,6);
 if(!l.length)return `<p class='compact muted'>Nenhum assunto encontrado.</p>`;
 return l.map(x=>`<button type='button' class='oqg-res' data-s='${esc(x.id)}'><b>${esc(x.id)}</b>${esc(x.assunto)}${has.has(x.id)?'':' · sem respostas ainda'}</button>`).join('')}
function dom(){
 const sc=qs.filter(q=>q.subject===st.sub);
 let d=0;sc.forEach(q=>{const a=lastQ.get(q.id);if(a&&a.ok&&a.p_k>=META/100)d++});
 return [d,sc.length]}
const dtxt=dg=>Object.entries(dg).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${esc(k)} ×${v}`).join(', ');
function html(){
 const gen=series('all',st.n),full=series('all',0);
 let h=`<h2>Meta de 95%</h2><p class='compact muted'>Acerto = acertos ÷ questões respondidas. O gráfico considera blocos com questões principais inéditas, incluindo contra-ataques. Métrica distinta da primeira resposta do Mapa.</p>`;
 const chip=(v,l)=>`<button type='button' class='oqg-chip${st.n===v?' on':''}' data-n='${v}'>${l}</button>`;
 h+=`<div class='oqg-chips'>${chip(10,'Últimas 10 baterias')}${chip(0,'Todas as baterias')}</div>`;
 if(!gen.length)return h+`<p class='compact muted'>Ainda não há baterias respondidas.</p>`;
 const [A,N]=sum(gen),avg=100*A/N,last=gen[gen.length-1];
 h+=`<div class='oqg-big'><b style='color:${col(avg)}'>${Math.round(avg)}%</b><span>${A} acertos em ${N} questões, todos os assuntos (${st.n?'últimas '+gen.length+' de 10':'todas as '+gen.length} baterias)</span></div>`;
 h+=`<div class='oqg-prog'><i style='width:${Math.min(100,avg)}%;background:${col(avg)}'></i><u style='left:${META}%'></u></div>`;
 if(avg>=META)h+=`<div class='compact'>Dentro da meta de 95%.</div>`;
 else{const x=Math.ceil(19*N-20*A);h+=`<div class='compact'>Faltam ${Math.round(META-avg)} pontos. Sem errar nenhuma, são ${x} questões seguidas (${Math.ceil(x/10)} baterias de 10) para chegar a 95%.</div>`}
 h+=`<p class='compact muted'>Numa bateria de ${last.n} questões, a meta de 95% permite ${Math.floor(last.n*0.05)} erro${Math.floor(last.n*0.05)===1?'':'s'}.</p>`;
 let tr=`Tendência: aparece com 6 baterias (você tem ${full.length}).`;
 if(full.length>=6){const f=x=>{const [a,n]=sum(x);return 100*a/n},df=f(full.slice(-3))-f(full.slice(-6,-3));tr=`Tendência: ${df>=3?'▲ subindo':df<=-3?'▼ caindo':'▬ estável'} (${df>0?'+':''}${Math.round(df)} pontos, 3 últimas baterias contra as 3 anteriores).`}
 h+=`<p class='compact muted'>${tr}</p>`;
 h+=`<div class='oqg-search'><input id='oqg-q' type='search' placeholder='Buscar um assunto (ex.: #001 ou uma palavra)' value='${esc(st.q)}' autocomplete='off'><div id='oqg-res'>${res(st.q)}</div></div>`;
 let cr=gen;
 if(st.sub!=='all'){
  const sr=series(st.sub,st.n);cr=sr;
  if(sr.length){const [a2,n2]=sum(sr),p2=100*a2/n2,[d,tot]=dom();
   h+=`<div class='oqg-sub'><div class='t'><b>${esc(st.sub)}</b> ${esc(nameOf(st.sub))}</div><div class='v'><b style='color:${col(p2)}'>${Math.round(p2)}%</b><span class='compact muted'>${a2} acertos em ${n2} questões deste assunto (${sr.length} bateria${sr.length>1?'s':''})</span></div><div class='compact'>Estimativa heurística: <b>${d} de ${tot}</b> questões com última resposta certa e estimativa p ≥ 95%; não comprova domínio.</div><a class='button' href='index.html?aula=${encodeURIComponent(st.sub)}'>Ler aula</a><button type='button' class='oqg-chip' data-clear='1' style='margin-top:8px'>Ver só o geral</button></div>`}
  else{const [d,tot]=dom();h+=`<div class='oqg-sub'><div class='t'><b>${esc(st.sub)}</b> ${esc(nameOf(st.sub))}</div><p class='compact muted'>Este assunto ainda não tem baterias respondidas. Domínio: ${d} de ${tot}.</p><a class='button' href='index.html?aula=${encodeURIComponent(st.sub)}'>Ler aula</a><button type='button' class='oqg-chip' data-clear='1'>Ver só o geral</button></div>`;cr=[]}
 }
 if(!cr.length)return h;
 if(st.sel===null||st.sel>=cr.length)st.sel=cr.length-1;
 const W=320,H=190,L=30,R=6,T=16,Bm=34,pw=W-L-R,ph=H-T-Bm,Y=p=>T+(1-p/100)*ph,band=pw/cr.length,bw=Math.min(36,band*0.62),step=Math.ceil(cr.length/7);
 let g=`<h3 class='oqg-h3'>Cada bateria${st.sub==='all'?'':' de '+esc(st.sub)}</h3><svg class='oqg-svg' viewBox='0 0 ${W} ${H}' role='img' aria-label='Acerto por bateria'>`;
 [0,50,100].forEach(v=>{g+=`<line x1='${L}' x2='${W-R}' y1='${Y(v)}' y2='${Y(v)}' stroke='#285865'/><text x='${L-4}' y='${Y(v)+3}' text-anchor='end' fill='#BED0D5' font-size='9'>${v}%</text>`});
 g+=`<line x1='${L}' x2='${W-R}' y1='${Y(META)}' y2='${Y(META)}' stroke='#FFB74D' stroke-dasharray='4 3'/>`;
 cr.forEach((r,i)=>{
  const x=L+band*i+band/2,y=Y(r.p),hh=Y(0)-y,sel=i===st.sel;
  g+=`<rect x='${x-band/2}' y='${T-6}' width='${band}' height='${ph+Bm}' fill='${sel?'rgba(255,255,255,.07)':'transparent'}' data-i='${i}'/>`;
  g+=`<rect x='${x-bw/2}' y='${y}' width='${bw}' height='${Math.max(hh,1.5)}' rx='2' fill='${col(r.p)}'${sel?` stroke='#fff' stroke-width='1.5'`:''} pointer-events='none'/>`;
  if(cr.length<=12||sel)g+=`<text x='${x}' y='${Math.max(y-3,10)}' text-anchor='middle' fill='#fff' font-size='9' pointer-events='none'>${Math.round(r.p)}%</text>`;
  if(i%step===0||sel)g+=`<text x='${x}' y='${Y(0)+12}' text-anchor='middle' fill='#BED0D5' font-size='8' pointer-events='none'>${fmt(r.t,{day:'2-digit',month:'2-digit'})}</text><text x='${x}' y='${Y(0)+22}' text-anchor='middle' fill='#A5BDC3' font-size='7' pointer-events='none'>${r.n}q</text>`});
 g+='</svg>';
 const leg=`<div class='oqg-leg'><span><i style='background:#2ecc71'></i>95% ou mais</span><span><i style='background:#ffc400'></i>80% a 94%</span><span><i style='background:#ff4d4f'></i>abaixo de 80%</span><span><i class='dash'></i>meta 95%</span></div>`;
 const r=cr[st.sel],need=Math.ceil(r.n*META/100),err=r.n-r.a;
 const subTxt=Object.entries(r.subs).map(([k,v])=>`${esc(k)}: ${v.a}/${v.n}`).join(' · ');
 const verdict=r.a>=need?'Dentro da meta de 95%.':`Faltaram ${need-r.a} acerto${need-r.a>1?'s':''} para a meta de 95% (seriam ${need} de ${r.n}).`;
 const det=`<div class='oqg-det' style='border-left-color:${col(r.p)}'><b>Bateria de ${fmt(r.t,{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</b><div>${r.a} de ${r.n} acertos (${Math.round(r.p)}%) · ${err} erro${err===1?'':'s'}</div><div>${verdict}</div>${err?`<div>Erros: ${dtxt(r.dg)||'sem diagnóstico'}</div>`:''}<div class='muted'>Assuntos da bateria: ${subTxt}</div></div>`;
 const tot={};cr.forEach(x=>{for(const k in x.dg)tot[k]=(tot[k]||0)+x.dg[k]});
 const top=Object.entries(tot).sort((a,b)=>b[1]-a[1]).slice(0,3),te=Object.values(tot).reduce((s,v)=>s+v,0);
 let cz=`<h3 class='oqg-h3'>Principais causas de erro${st.sub==='all'?'':' em '+esc(st.sub)}</h3>`;
 cz+=top.length?top.map(([k,v])=>`<div class='oqg-cz'><b>${esc(k)}</b> ×${v} (${Math.round(100*v/te)}% dos erros)${ACAO[k]?`<div class='muted'>${esc(ACAO[k])}</div>`:''}</div>`).join(''):`<p class='compact muted'>Nenhum erro com diagnóstico neste filtro.</p>`;
 return h+g+leg+det+cz}
function draw(sec){
 sec.innerHTML=html();
 const inp=sec.querySelector('#oqg-q'),box=sec.querySelector('#oqg-res');
 if(inp)inp.oninput=()=>{st.q=inp.value;box.innerHTML=res(st.q)};
 if(box)box.onclick=e=>{const b=e.target.closest('[data-s]');if(b){st.sub=b.dataset.s;st.q='';st.sel=null;draw(sec)}};
 sec.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{st.n=+b.dataset.n;st.sel=null;draw(sec)});
 sec.querySelectorAll('[data-clear]').forEach(b=>b.onclick=()=>{st.sub='all';st.sel=null;draw(sec)});
 sec.querySelectorAll('[data-i]').forEach(e=>e.onclick=()=>{st.sel=+e.dataset.i;draw(sec)})}
function mount(sec){
 sec.dataset.oqg='1';st.sel=null;
 sec.innerHTML=`<h2>Meta de 95%</h2><p class='compact muted'>Carregando…</p>`;
 load().then(()=>draw(sec)).catch(()=>{sec.innerHTML=`<h2>Meta de 95%</h2><p class='compact muted'>Não foi possível carregar o painel.</p>`})}
function scan(){
 const hs=[...document.querySelectorAll('#oq h2')];
 hs.forEach(x=>{if(x.textContent==='Meta de 95% por assunto'||x.textContent==='Erros por diagnóstico'){const c=x.closest('section');if(c)c.style.display='none'}});
 const h=hs.find(x=>x.textContent==='Acerto por bloco'),sec=h&&h.closest('section');
 if(sec&&!sec.dataset.oqg)mount(sec)}
new MutationObserver(scan).observe(document.body,{childList:true,subtree:true});scan();
})();
