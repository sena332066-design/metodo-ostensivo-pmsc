/* PVO / desempenho: precisão inicial, repetição, reforço, contra-ataque e retenção independentes. */
(function(g){
'use strict';
const META=95,TZ='America/Sao_Paulo';
const MODES={first:{label:'Precisão inicial',desc:'Primeira resposta de cada questão principal, sem contra-ataques.',target:true},repeat:{label:'Repetições',desc:'Novas respostas a questões principais já vistas, sem contra-ataques.'},ref:{label:'Reforço',desc:'Respostas do banco de reforço, sem contra-ataques.',target:true},ca:{label:'Contra-ataques',desc:'Contra-ataques do bloco (reteste), separados da primeira resposta, do TAC e da retenção espaçada.'},ret:{label:'Retenção',desc:'Respostas espaçadas D+1, D+3 e D+7, agrupadas pelo bloco de origem.'}};
const order=(a,b)=>Date.parse(a.t)-Date.parse(b.t)||String(a.id).localeCompare(String(b.id));
function build(at,qq,ret){
 const qmap=new Map(qq.map(q=>[q.id,q])),seen=new Set(),groups=Object.fromEntries(Object.keys(MODES).map(k=>[k,new Map()]));let excluded=0;
 function add(mode,id,t,sub,ok,diag,stage){
  if(typeof ok!=='boolean'||!Number.isFinite(Date.parse(t))||!id||!sub){excluded++;return}
  const m=groups[mode];let b=m.get(id);if(!b){b={id,t,rows:[]};m.set(id,b)}if(Date.parse(t)>Date.parse(b.t))b.t=t;
  b.rows.push({sub,ok,diag:typeof diag==='string'?diag.trim():'',stage});
 }
 for(const a of [...at].sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at)||String(a.block_id).localeCompare(String(b.block_id))||String(a.question_id).localeCompare(String(b.question_id))||Number(a.retest)-Number(b.retest))){
  const q=qmap.get(a.question_id);if(!q||q.subject!==a.subject||!['principal','reforco'].includes(q.banco)||typeof a.retest!=='boolean'||typeof a.ok!=='boolean'||!Number.isFinite(Date.parse(a.created_at))||!a.block_id){excluded++;continue}
  const mode=a.retest?'ca':q.banco==='reforco'?'ref':seen.has(a.question_id)?'repeat':'first';
  if(!a.retest&&q.banco==='principal')seen.add(a.question_id);
  add(mode,a.block_id,a.created_at,a.subject,a.ok,a.diag,null);
 }
 if(Array.isArray(ret))for(const a of ret){const q=qmap.get(a.source_id);if(!q||![1,3,7].includes(a.stage)){excluded++;continue}add('ret',a.origin_block,a.answered_at,q.subject,a.ok,'',a.stage)}
 return {groups:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,[...v.values()].sort(order)])),excluded,retAvailable:Array.isArray(ret)};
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
const color=(p,target)=>!target?'#6CB9B9':p>=95?'#36d17a':p>=80?'#FFB74D':'#ff6b70';
const style=document.createElement('style');style.textContent=`
#oq .oqg-v2{--oqg-ink:#F3F5F7;--oqg-muted:#BED0D5;--oqg-line:#285865;--oqg-accent:#F57C00;min-width:0;color:var(--oqg-ink);font-variant-numeric:tabular-nums}
#oq .oqg-v2 *{box-sizing:border-box}
#oq .oqg-v2 h3{font-size:15px;letter-spacing:.01em;margin:0;color:var(--oqg-ink)}
#oq .oqg-v2 p{margin:0;line-height:1.55}
#oq .oqg-note{font-size:12px;color:var(--oqg-muted);overflow-wrap:anywhere}
#oq .oqg-controls{display:grid;gap:10px;margin:12px 0}
#oq .oqg-tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
#oq .oqg-v2 button,#oq .oqg-v2 select{min-height:44px;max-width:100%;font:inherit;font-size:13px;line-height:1.35;color:var(--oqg-ink);background:#082E38;border:1px solid #43818B;border-radius:8px;padding:8px 10px;white-space:normal;overflow-wrap:anywhere;cursor:pointer;box-shadow:none;transform:none}
#oq .oqg-v2 button:focus-visible,#oq .oqg-v2 select:focus-visible,#oq .oqg-v2 summary:focus-visible{outline:2px solid var(--oqg-accent);outline-offset:2px}
#oq .oqg-v2 button[aria-pressed=true]{border-color:var(--oqg-accent);background:#103F48;box-shadow:inset 0 -2px var(--oqg-accent)}
#oq .oqg-tab{text-align:left;display:flex;flex-direction:column;gap:3px}
#oq .oqg-tab small{font-size:11px;color:var(--oqg-muted)}
#oq .oqg-tab b{font-size:15px;color:var(--oqg-ink)}
#oq .oqg-tab[aria-pressed=true] b{color:#FFB74D}
#oq .oqg-filters{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
#oq .oqg-filters label{font-size:11px;color:var(--oqg-muted);display:grid;gap:4px;min-width:0}
#oq .oqg-filters select{width:100%;text-overflow:ellipsis}
#oq .oqg-link{display:inline-flex;min-height:44px;align-items:center;color:#FFB74D;font-size:12px;text-decoration:underline;text-underline-offset:3px}
#oq .oqg-v2 button:disabled{opacity:.45;cursor:not-allowed}
#oq .oqg-chart-scroll:focus-visible{outline:2px solid var(--oqg-accent);outline-offset:2px}
#oq .oqg-section-head h3{max-width:100%;overflow-wrap:anywhere}
#oq .oqg-hero{padding:14px;background:linear-gradient(145deg,#103F48,#082E38);border:1px solid var(--oqg-line);border-radius:12px}
#oq .oqg-hero-title{display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap}
#oq .oqg-number{font-size:clamp(32px,7vw,44px);font-weight:750;letter-spacing:-.045em;line-height:1.15}
#oq .oqg-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0 8px;padding-top:12px;border-top:1px solid var(--oqg-line)}
#oq .oqg-kpis div{min-width:0;display:grid;gap:2px}
#oq .oqg-kpis b{font-size:18px;font-weight:700}
#oq .oqg-kpis small{font-size:11px;color:var(--oqg-muted)}
#oq .oqg-track{height:6px;background:#285865;border-radius:6px;position:relative;margin:10px 0 8px}
#oq .oqg-track i{display:block;height:100%;border-radius:6px;background:#6CB9B9}
#oq .oqg-track u{position:absolute;top:-3px;height:12px;width:2px;background:#FFB74D}
#oq .oqg-part{margin-top:16px}
#oq .oqg-section-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px}
#oq .oqg-chart-scroll{overflow-x:auto;overscroll-behavior-x:contain;padding:2px 2px 5px;max-width:100%}
#oq .oqg-chart{display:grid;grid-template-columns:repeat(var(--count),minmax(48px,1fr));gap:4px;position:relative;min-width:calc(var(--count)*52px)}
#oq .oqg-chart button{min-width:0;display:grid;grid-template-rows:20px 100px 17px 16px;justify-items:center;gap:3px;border:1px solid transparent;background:transparent;padding:5px 2px;border-radius:8px}
#oq .oqg-chart button[aria-pressed=true]{border-color:#43818B;box-shadow:none;background:#103F48}
#oq .oqg-chart .oqg-bararea{display:flex;align-items:flex-end;width:100%;height:100%;justify-content:center;position:relative;border-bottom:1px solid #43818B;background:repeating-linear-gradient(to top,transparent 0,transparent calc(50% - 1px),#285865 calc(50% - 1px),#285865 50%)}
#oq .oqg-chart .oqg-bararea u{position:absolute;top:5%;left:0;right:0;border-top:1px dashed #FFB74D;z-index:1}
#oq .oqg-chart .oqg-bararea i{width:62%;height:var(--bar);min-height:2px;border-radius:4px 4px 1px 1px;opacity:.9}
#oq .oqg-chart b{font-size:11px;white-space:nowrap}
#oq .oqg-chart small{font-size:10px;color:var(--oqg-muted);white-space:nowrap}
#oq .oqg-nav{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:4px 0}
#oq .oqg-detail{padding:12px;border:1px solid var(--oqg-line);border-radius:9px;background:#082E38;margin-top:8px;display:grid;gap:5px}
#oq .oqg-detail strong{font-size:15px}
#oq .oqg-v2 details{margin-top:14px;border-top:1px solid var(--oqg-line);padding-top:6px}
#oq .oqg-v2 summary{min-height:44px;padding:10px 0;font-size:14px;font-weight:650;cursor:pointer}
#oq .oqg-diagnosis{display:grid;gap:8px;padding-bottom:8px}
#oq .oqg-cause{display:grid;gap:4px}
#oq .oqg-cause div{display:flex;justify-content:space-between;gap:8px;font-size:12px;overflow-wrap:anywhere}
#oq .oqg-cause i{height:4px;display:block;background:#285865;border-radius:4px}
#oq .oqg-cause i span{display:block;background:#6CB9B9;height:100%;border-radius:4px}
#oq .oqg-empty{border:1px dashed #43818B;border-radius:9px;padding:14px;color:var(--oqg-muted);font-size:13px}
#oq .oqg-stage{display:flex;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--oqg-muted)}
@media(min-width:760px){#oq .oqg-tabs{grid-template-columns:repeat(5,minmax(0,1fr))}}
@media(prefers-reduced-motion:reduce){#oq .oqg-v2 *{animation:none!important;transition:none!important}}

/* Direção visual: instrumentação PVO, sem camadas de movimento sobre o texto. */
#oq .oqg-v2{--oqg-glass:#0a3440;--oqg-depth:#06242e;--oqg-glow:#6CB9B9;--oqg-ease:cubic-bezier(.19,1,.22,1)}
#oq .oqg-controls{gap:12px}
#oq .oqg-tabs{gap:8px}
#oq .oqg-v2 .oqg-tab{position:relative;overflow:hidden;isolation:isolate;min-height:76px;padding:10px 12px;border-color:#38636c;background:linear-gradient(135deg,#103d47,#082c36 80%);box-shadow:0 3px 8px #031e2844,inset 0 1px #ffffff09;transition:border-color .2s,background .2s,box-shadow .2s}
#oq .oqg-tab:before{content:'';position:absolute;inset:0 0 auto;height:2px;background:linear-gradient(90deg,transparent,#6CB9B9,transparent);opacity:.22;pointer-events:none}
#oq .oqg-tab b{font-size:20px;letter-spacing:-.035em}
#oq .oqg-v2 .oqg-tab[aria-pressed=true]{border-color:#F57C00;background:radial-gradient(ellipse at 100% 0,#70461355,transparent 70%),linear-gradient(135deg,#174b51,#092d37);box-shadow:inset 0 -2px #F57C00,0 0 16px #F57C0017}
#oq .oqg-tab[aria-pressed=true]:before{background:linear-gradient(90deg,transparent,#FFB74D,transparent);opacity:.85}
#oq .oqg-tabs .oqg-tab:last-child:nth-child(odd){grid-column:1/-1}
#oq .oqg-filters{gap:8px}
#oq .oqg-v2 .oqg-filters select{display:block;appearance:none;-webkit-appearance:none;min-width:0;min-height:46px;line-height:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:8px 26px 8px 10px;background:#082e38 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='m4 6 4 4 4-4' stroke='%23bed0d5' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round' fill='none'/%3E%3C/svg%3E") no-repeat right 9px center/14px;border-radius:9px}
#oq .oqg-hero{position:relative;overflow:hidden;isolation:isolate;padding:16px;background:radial-gradient(ellipse at 86% 14%,#0F8B8D24,transparent 58%),linear-gradient(150deg,#113f4c,#082b36 65%,#062731);border-color:#3b727b;box-shadow:inset 0 1px #ffffff10,0 9px 24px #031d273b}
#oq .oqg-hero:before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(90deg,transparent 95%,#6cb9b916 95%),linear-gradient(0deg,transparent 95%,#6cb9b916 95%);background-size:24px 24px;mask-image:linear-gradient(135deg,transparent 35%,#000)}
#oq .oqg-hero:after{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(110deg,transparent 35%,#6cb9b91c 49%,transparent 64%);transform:translateX(-110%)}
#oq .oqg-hero-title{padding-bottom:8px;border-bottom:1px solid #43818b55}
#oq .oqg-readout{display:grid;grid-template-columns:minmax(0,1fr) minmax(80px,112px);gap:6px;align-items:center;margin:10px 0}
#oq .oqg-readout .oqg-number{font-size:clamp(34px,8vw,48px);text-shadow:0 0 18px color-mix(in srgb,currentColor 25%,transparent);overflow-wrap:normal}
#oq .oqg-readout .oqg-note{margin-top:4px}
#oq .oqg-gauge{display:block;width:100%;max-width:112px;justify-self:end;overflow:visible}
#oq .oqg-gauge .oqg-arc{stroke-dasharray:var(--value) 100;transform:rotate(-90deg);transform-origin:50% 50%;filter:drop-shadow(0 0 3px currentColor)}
#oq .oqg-gauge .oqg-orbit{transform-origin:50% 50%;opacity:.8}
#oq .oqg-gauge .oqg-ring-bg{stroke:#285865}
#oq .oqg-kpis{gap:6px}
#oq .oqg-kpis div{padding:8px 6px;background:#062731a6;border:1px solid #285865;border-radius:7px}
#oq .oqg-kpis b{font-size:20px}
#oq .oqg-track{height:7px;background:#062731;border:1px solid #285865;box-sizing:content-box}
#oq .oqg-track i{box-shadow:0 0 8px color-mix(in srgb,currentColor 35%,transparent);transform-origin:left}
#oq .oqg-section-head{padding-top:4px}
#oq .oqg-chart-scroll{background:linear-gradient(180deg,#062731bf,#0b3540 85%);border:1px solid #285865;border-radius:11px;padding:8px 4px 6px;margin-top:10px}
#oq .oqg-chart{grid-template-columns:repeat(var(--count),minmax(52px,1fr));min-width:calc(var(--count)*56px);gap:4px}
#oq .oqg-chart button{position:relative;grid-template-rows:20px 120px 17px 16px;gap:3px;min-height:44px;transition:background .2s,border-color .2s}
#oq .oqg-chart button[aria-pressed=true]{border-color:#F57C00;background:linear-gradient(180deg,#F57C0010,#103f48 80%);box-shadow:inset 0 -2px #F57C00}
#oq .oqg-chart .oqg-bararea{background:linear-gradient(to top,transparent calc(50% - .5px),#43818b66 50%,transparent calc(50% + .5px));border-top:1px solid #43818b44}
#oq .oqg-chart .oqg-bararea i{min-height:0;height:var(--bar);width:min(70%,68px);position:relative;overflow:hidden;opacity:1;transform-origin:bottom;box-shadow:inset 0 0 0 1px #ffffff18,0 0 10px color-mix(in srgb,var(--bar-color) 24%,transparent);background:linear-gradient(90deg,#00000026,transparent 30%,#ffffff20 65%,transparent),linear-gradient(0deg,color-mix(in srgb,var(--bar-color) 50%,#062731),var(--bar-color))!important}
#oq .oqg-chart .oqg-bararea i:after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(0deg,transparent 0 7px,#ffffff14 7px 8px);pointer-events:none}
#oq .oqg-chart button[aria-pressed=true] .oqg-bararea i{box-shadow:inset 0 1px #ffffff75,0 0 15px color-mix(in srgb,var(--bar-color) 42%,transparent)}
#oq .oqg-chart .oqg-bararea i[style*="--bar:0%;"]{box-shadow:none}
#oq .oqg-chart b{font-size:12px}
#oq .oqg-detail{position:relative;background:linear-gradient(115deg,#103e48,#082e38 70%);border-left:2px solid #F57C00;box-shadow:0 4px 14px #031e2833}
#oq .oqg-v2 summary{color:#FFB74D}
#oq .oqg-cause i span{transform-origin:left;background:linear-gradient(90deg,#0F8B8D,#6CB9B9)}
#oq .oqg-cause div span{min-width:0}
#oq .oqg-cause div b{flex:none}
#oq .oqg-loading{position:relative;display:grid;gap:8px;padding:12px;border:1px solid #285865;border-radius:10px;background:#082e38}
#oq .oqg-loading i{height:14px;border-radius:5px;background:linear-gradient(90deg,#143f49 20%,#285865 50%,#143f49 80%);background-size:200% 100%}
#oq .oqg-loading i:last-child{width:65%}
@media(min-width:760px){#oq .oqg-tabs .oqg-tab:last-child:nth-child(odd){grid-column:auto}}
@media(max-width:360px){#oq .oqg-filters{grid-template-columns:minmax(0,1fr)}#oq .oqg-readout{grid-template-columns:minmax(0,1fr) 78px}#oq .oqg-hero{padding:12px}}
@media(hover:hover){#oq .oqg-v2 .oqg-tab:hover,#oq .oqg-chart button:hover{border-color:#6CB9B9}}
@keyframes oqg-rise{from{opacity:.62;transform:translateY(9px)}to{opacity:1;transform:translateY(0)}}
@keyframes oqg-grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes oqg-fill{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes oqg-arc{from{stroke-dasharray:0 100}to{stroke-dasharray:var(--value) 100}}
@keyframes oqg-orbit{from{transform:rotate(-60deg)}to{transform:rotate(300deg)}}
@keyframes oqg-sweep{from{transform:translateX(-110%)}to{transform:translateX(110%)}}
@keyframes oqg-shimmer{from{background-position:100% 0}to{background-position:-100% 0}}
#oq .oqg-v2[data-cine="immersive"] .oqg-enter .oqg-tab{animation:oqg-rise 420ms var(--oqg-ease) both;animation-delay:calc(var(--seq)*48ms)}
#oq .oqg-v2[data-cine="immersive"] .oqg-enter.oqg-hero{animation:oqg-rise 450ms var(--oqg-ease) both}
#oq .oqg-v2[data-cine="immersive"] .oqg-enter.oqg-hero:after{animation:oqg-sweep 1000ms ease-out 1}
#oq .oqg-v2[data-cine="immersive"] .oqg-enter .oqg-orbit{animation:oqg-orbit 1400ms var(--oqg-ease) 1}
#oq .oqg-v2[data-cine="immersive"] .oqg-enter .oqg-arc{animation:oqg-arc 950ms var(--oqg-ease) both}
#oq .oqg-v2[data-cine="immersive"] .oqg-enter .oqg-track i,#oq .oqg-v2[data-cine="immersive"] .oqg-enter .oqg-cause i span{animation:oqg-fill 650ms var(--oqg-ease) both}
#oq .oqg-v2[data-cine="immersive"] .oqg-enter .oqg-bararea i{animation:oqg-grow 700ms var(--oqg-ease) both;animation-delay:calc(var(--seq)*45ms)}
#oq .oqg-v2[data-cine="immersive"] .oqg-enter.oqg-detail{animation:oqg-rise 320ms var(--oqg-ease) both}
#oq .oqg-v2[data-cine="balanced"] .oqg-enter .oqg-arc{animation:oqg-arc 420ms var(--oqg-ease) both}
#oq .oqg-v2[data-cine="balanced"] .oqg-enter .oqg-bararea i{animation:oqg-grow 360ms var(--oqg-ease) both}
#oq .oqg-v2[data-cine="immersive"] .oqg-loading i{animation:oqg-shimmer 850ms linear 2}
#oq .oqg-v2:is([data-cine="off"],[data-cine="minimal"]) *,#oq .oqg-v2:is([data-cine="off"],[data-cine="minimal"]) *:before,#oq .oqg-v2:is([data-cine="off"],[data-cine="minimal"]) *:after{animation:none!important;transition:none!important}
@media(prefers-reduced-motion:reduce){#oq .oqg-v2 *,#oq .oqg-v2 *:before,#oq .oqg-v2 *:after{animation:none!important;transition:none!important}}
`;document.head.appendChild(style);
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
 const [at,qq,ret]=await Promise.all([page('mo_attempts','subject,block_id,ok,created_at,question_id,diag,retest',['created_at','block_id','question_id','retest'],r=>r.block_id+'|'+r.question_id+'|'+r.retest),page('mo_questions','id,subject,banco',['id'],r=>r.id),page('mo_nc_retention_answers','source_id,origin_block,stage,ok,answered_at',['answered_at','source_id','origin_block','stage'],r=>r.source_id+'|'+r.origin_block+'|'+r.stage).catch(()=>null)]);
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
 return '<svg class="oqg-gauge" viewBox="0 0 112 112" aria-hidden="true" style="color:'+tone+';--value:'+n+'"><circle cx="56" cy="56" r="49" fill="none" stroke="#43818b" stroke-width="1" stroke-dasharray="1 5"/><circle class="oqg-ring-bg" cx="56" cy="56" r="39" fill="none" stroke-width="7"/>'+(p===null?'':'<circle class="oqg-arc" cx="56" cy="56" r="39" pathLength="100" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="butt"/>')+'<g class="oqg-orbit" fill="none" stroke="#FFB74D" stroke-width="1.4"><path d="M56 7a49 49 0 0 1 35 15M56 105a49 49 0 0 1-35-15"/><circle cx="56" cy="7" r="2" fill="#FFB74D"/></g><circle cx="56" cy="56" r="24" fill="#082e38" stroke="#43818b66"/><path d="M42 56h7l4-10 6 20 4-10h7" fill="none" stroke="#6CB9B9" stroke-width="1.5" stroke-linejoin="round"/></svg>';
}

function render(body,data,focus){
 const m=MODES[st.mode],rows=series(data,st.mode,st.sub,st.n),sum=total(rows),d=diagnose(rows);
 const label=st.mode==='ret'?'grupos de origem':'baterias';
 const tab=Object.entries(MODES).map(([k,v])=>{const s=total(series(data,k,st.sub,st.n));return '<button type="button" class="oqg-tab" data-mode="'+k+'" aria-pressed="'+(k===st.mode)+'"><small>'+esc(v.label)+'</small><b>'+((k==='ret'&&!data.retAvailable)?'Indisponível':pct(s.p))+'</b><small>'+((k==='ret'&&!data.retAvailable)?'Falha de leitura':s.a+'/'+s.n+' respostas')+'</small></button>'}).join('');
 const opts='<option value="all">Todos os assuntos</option>'+BASE.map(x=>'<option value="'+esc(x.id)+'"'+(st.sub===x.id?' selected':'')+'>'+esc(x.id+' — '+x.assunto)+'</option>').join('');
 let h='<div class="oqg-controls"><div class="oqg-tabs" role="group" aria-label="Modalidade de desempenho">'+tab+'</div><div class="oqg-filters"><label>Período<select data-period><option value="10"'+(st.n===10?' selected':'')+'>Últimos 10 blocos</option><option value="0"'+(st.n===0?' selected':'')+'>Todos os blocos</option></select></label><label>Assunto<select data-sub>'+opts+'</select></label></div><p class="oqg-note">Cada modalidade tem sua própria amostra no período e assunto escolhidos.</p>'+(st.sub!=='all'?'<a class="oqg-link" href="index.html?aula='+encodeURIComponent(st.sub)+'">Ler aula '+esc(st.sub)+'</a>':'')+'</div>';
 const unavailable=st.mode==='ret'&&!data.retAvailable;
 h+='<div class="oqg-hero"><div class="oqg-hero-title"><h3>'+esc(m.label)+'</h3><span class="oqg-note">'+(unavailable?'Amostra indisponível':rows.length+' '+label)+'</span></div><div class="oqg-readout"><div><div class="oqg-number" style="color:'+color(sum.p??0,m.target&&sum.n>0)+'">'+pct(sum.p)+'</div><p class="oqg-note">'+esc(m.desc)+'</p></div>'+gauge(sum.p,color(sum.p??0,m.target&&sum.n>0))+'</div><div class="oqg-kpis"><div><small>Acertos</small><b>'+(unavailable?'—':sum.a)+'</b></div><div><small>Erros</small><b>'+(unavailable?'—':sum.e)+'</b></div><div><small>Respostas</small><b>'+(unavailable?'—':sum.n)+'</b></div></div>';
 if(m.target&&sum.n){h+='<div class="oqg-track" aria-hidden="true"><i style="width:'+sum.p+'%;background:'+color(sum.p,true)+'"></i><u style="left:95%"></u></div><p class="oqg-note">Meta 95% · '+(sum.p>=95?'atingida neste recorte':num(95-sum.p)+' p.p. abaixo da meta')+'</p>'}
 if(st.mode==='ret'&&sum.n){h+='<div class="oqg-stage">'+[1,3,7].map(s=>{const r=rows.flatMap(b=>b.rows).filter(x=>x.stage===s);return '<span>D+'+s+': '+r.filter(x=>x.ok).length+'/'+r.length+'</span>'}).join('')+'</div>'}
 h+='</div>';
 if(data.excluded)h+='<p class="oqg-note">Registros incompatíveis excluídos deste painel: '+data.excluded+'. Confira a integridade dos dados.</p>';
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
 sec.innerHTML='<h2>Desempenho e evolução</h2><div class="oqg-v2"></div>';refresh(sec.querySelector('.oqg-v2'));
}
g.addEventListener('pagehide',()=>cineObserver?.disconnect());
new MutationObserver(scan).observe(document.body,{childList:true,subtree:true});scan();
})(typeof window==='undefined'?globalThis:window);
