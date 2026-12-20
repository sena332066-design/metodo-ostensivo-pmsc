'use strict';
(()=>{
const cfg=window.MO_CONFIG;if(!window.supabase||!cfg)return;
const cl=supabase.createClient(cfg.url,cfg.publishableKey);
const META=95,TZ='America/Sao_Paulo';
const esc=s=>{const d=document.createElement('div');d.textContent=String(s??'');return d.innerHTML};
const st={sub:'all',n:20,sel:null};
let blocks=[];
const css=`.oqg-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.oqg-chip{min-height:36px;padding:6px 12px;border-radius:18px;border:1px solid #3a3a42;background:#17171a;color:#e8e8ec;font:inherit;font-size:13px}.oqg-chip.on{background:#ffc400;color:#111;border-color:#ffc400;font-weight:700}.oqg-sum{display:flex;gap:8px;margin:10px 0}.oqg-sum span{flex:1;padding:8px;border-radius:8px;background:#17171a;font-size:12px;color:#8f8f99;display:flex;flex-direction:column}.oqg-sum b{font-size:20px;color:#fff}.oqg-svg{width:100%;height:auto;display:block;touch-action:manipulation}.oqg-svg rect[data-i]{cursor:pointer}.oqg-leg{display:flex;flex-wrap:wrap;gap:12px;font-size:11px;color:#8f8f99;margin:6px 0}.oqg-leg i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:4px;vertical-align:-1px}.oqg-leg i.dash{height:0;border-top:2px dashed #ffc400;border-radius:0;width:14px}.oqg-det{margin-top:8px;padding:10px 12px;border-left:5px solid;border-radius:8px;background:#17171a;font-size:13px;line-height:1.5}`;
const sty=document.createElement('style');sty.textContent=css;document.head.appendChild(sty);
async function load(){
 const out=[];
 for(let f=0;;f+=1000){
  const r=await cl.from('mo_attempts').select('subject,block_id,ok,created_at').order('created_at',{ascending:true}).range(f,f+999);
  if(r.error)throw r.error;out.push(...r.data);if(r.data.length<1000)break}
 const m=new Map();
 out.forEach(a=>{let b=m.get(a.block_id);if(!b)m.set(a.block_id,b={t:a.created_at,subs:{}});if(a.created_at>b.t)b.t=a.created_at;
  const s=b.subs[a.subject]||(b.subs[a.subject]={a:0,n:0});s.n++;if(a.ok)s.a++});
 blocks=[...m.values()].sort((x,y)=>x.t<y.t?-1:1)}
function series(){
 const rows=[];
 blocks.forEach(b=>{let a=0,n=0;
  if(st.sub==='all'){for(const k in b.subs){a+=b.subs[k].a;n+=b.subs[k].n}}
  else if(b.subs[st.sub]){a=b.subs[st.sub].a;n=b.subs[st.sub].n}
  if(n)rows.push({t:b.t,a,n,p:100*a/n,subs:b.subs})});
 return st.n?rows.slice(-st.n):rows}
const col=p=>p>=META?'#2ecc71':p>=80?'#ffc400':'#ff4d4f';
const fmt=(t,o)=>new Date(t).toLocaleString('pt-BR',Object.assign({timeZone:TZ},o));
function html(){
 const rows=series(),subs=[...new Set(blocks.flatMap(b=>Object.keys(b.subs)))].sort();
 const chip=(g,v,l)=>`<button type='button' class='oqg-chip${st[g]===v?' on':''}' data-g='${g}' data-v='${v}'>${l}</button>`;
 let h=`<h2>Acerto por bloco</h2><p class='compact muted'>Cada barra é um bloco respondido. Toque numa barra para ver os detalhes.</p>`;
 h+=`<div class='oqg-chips'>${chip('sub','all','Todos os assuntos')}${subs.map(s=>chip('sub',s,esc(s))).join('')}</div><div class='oqg-chips'>${chip('n',10,'Últimos 10')}${chip('n',20,'Últimos 20')}${chip('n',0,'Todos')}</div>`;
 if(!rows.length)return h+`<p class='compact muted'>Sem blocos para este filtro.</p>`;
 if(st.sel===null||st.sel>=rows.length)st.sel=rows.length-1;
 const A=rows.reduce((s,r)=>s+r.a,0),N=rows.reduce((s,r)=>s+r.n,0),ok=rows.filter(r=>r.p>=META).length,last=rows[rows.length-1];
 h+=`<div class='oqg-sum'><span>Média<b style='color:${col(100*A/N)}'>${Math.round(100*A/N)}%</b></span><span>Último bloco<b style='color:${col(last.p)}'>${Math.round(last.p)}%</b></span><span>Na meta de 95%<b>${ok} de ${rows.length}</b></span></div>`;
 const W=320,H=190,L=30,R=6,T=16,Bm=34,pw=W-L-R,ph=H-T-Bm,Y=p=>T+(1-p/100)*ph,band=pw/rows.length,bw=Math.min(36,band*0.62),step=Math.ceil(rows.length/7);
 let g=`<svg class='oqg-svg' viewBox='0 0 ${W} ${H}' role='img' aria-label='Acerto por bloco'>`;
 [0,50,100].forEach(v=>{g+=`<line x1='${L}' x2='${W-R}' y1='${Y(v)}' y2='${Y(v)}' stroke='#2a2a30'/><text x='${L-4}' y='${Y(v)+3}' text-anchor='end' fill='#8f8f99' font-size='9'>${v}%</text>`});
 g+=`<line x1='${L}' x2='${W-R}' y1='${Y(META)}' y2='${Y(META)}' stroke='#ffc400' stroke-dasharray='4 3'/>`;
 rows.forEach((r,i)=>{
  const x=L+band*i+band/2,y=Y(r.p),hh=Y(0)-y,sel=i===st.sel;
  g+=`<rect x='${x-band/2}' y='${T-6}' width='${band}' height='${ph+Bm}' fill='${sel?'rgba(255,255,255,.07)':'transparent'}' data-i='${i}'/>`;
  g+=`<rect x='${x-bw/2}' y='${y}' width='${bw}' height='${Math.max(hh,1.5)}' rx='2' fill='${col(r.p)}'${sel?` stroke='#fff' stroke-width='1.5'`:''} pointer-events='none'/>`;
  if(rows.length<=12||sel)g+=`<text x='${x}' y='${Math.max(y-3,10)}' text-anchor='middle' fill='#fff' font-size='9' pointer-events='none'>${Math.round(r.p)}%</text>`;
  if(i%step===0||sel)g+=`<text x='${x}' y='${Y(0)+12}' text-anchor='middle' fill='#8f8f99' font-size='8' pointer-events='none'>${fmt(r.t,{day:'2-digit',month:'2-digit'})}</text><text x='${x}' y='${Y(0)+22}' text-anchor='middle' fill='#6f6f78' font-size='7' pointer-events='none'>${r.n}q</text>`});
 g+='</svg>';
 const leg=`<div class='oqg-leg'><span><i style='background:#2ecc71'></i>95% ou mais</span><span><i style='background:#ffc400'></i>80% a 94%</span><span><i style='background:#ff4d4f'></i>abaixo de 80%</span><span><i class='dash'></i>meta 95%</span></div>`;
 const r=rows[st.sel],need=Math.ceil(r.n*META/100),err=r.n-r.a;
 const subTxt=Object.entries(r.subs).map(([k,v])=>`${esc(k)}: ${v.a}/${v.n}`).join(' · ');
 const verdict=r.a>=need?'Bloco dentro da meta de 95%.':`Faltaram ${need-r.a} acerto${need-r.a>1?'s':''} para a meta de 95% (seriam ${need} de ${r.n}).`;
 const det=`<div class='oqg-det' style='border-left-color:${col(r.p)}'><b>Bloco de ${fmt(r.t,{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</b><div>${r.a} de ${r.n} acertos (${Math.round(r.p)}%) · ${err} erro${err===1?'':'s'}</div><div>${verdict}</div><div class='muted'>Assuntos do bloco: ${subTxt}</div></div>`;
 return h+g+leg+det}
function draw(sec){
 sec.innerHTML=html();
 sec.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{const g=b.dataset.g;st[g]=g==='n'?+b.dataset.v:b.dataset.v;st.sel=null;draw(sec)});
 sec.querySelectorAll('[data-i]').forEach(e=>e.onclick=()=>{st.sel=+e.dataset.i;draw(sec)})}
function mount(sec){
 sec.dataset.oqg='1';st.sel=null;
 sec.innerHTML=`<h2>Acerto por bloco</h2><p class='compact muted'>Carregando…</p>`;
 load().then(()=>draw(sec)).catch(()=>{sec.innerHTML=`<h2>Acerto por bloco</h2><p class='compact muted'>Não foi possível carregar o gráfico.</p>`})}
function scan(){
 const h=[...document.querySelectorAll('#oq h2')].find(x=>x.textContent==='Acerto por bloco');
 const sec=h&&h.closest('section');
 if(sec&&!sec.dataset.oqg)mount(sec)}
new MutationObserver(scan).observe(document.body,{childList:true,subtree:true});scan();
})();
