/* Painel de patente. Somente leitura: lê mo_game_state, mo_game_medals e mo_game_events. */
(function(){
'use strict';
const root=document.getElementById('gp');
if(!root||!window.supabase||!window.MO_CONFIG)return;
function tok(){try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^sb-.*-auth-token$/.test(k)){const v=JSON.parse(localStorage.getItem(k));return(v&&(v.access_token||(v.currentSession&&v.currentSession.access_token)))||null}}}catch(e){}return null}
function mk(){const t=tok();if(!t)throw new Error('sem sessão: entre no Painel Geral e abra de novo');
 return supabase.createClient(window.MO_CONFIG.url,window.MO_CONFIG.publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{Authorization:'Bearer '+t}}})}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LIM=[0,500,1200,2000,3000,4200,5600,7200,9000,11000,13500,16000];
const LAST=LIM.length-1;
const MIL=['Soldado','Cabo','3º Sargento','2º Sargento','1º Sargento','Subtenente','2º Tenente','1º Tenente','Capitão','Major','Tenente-Coronel','Coronel'];
const NEU=['Iniciante','Aprendiz','Praticante','Competente','Proficiente','Avançado','Especialista','Veterano','Elite','Mestre','Grão-mestre','Lenda'];
const MEDALS=[['primeira','bronze','★','Primeira operação'],['combo8','prata','⚡','Combo 8'],['p95x3','ouro','◎','95% em 3'],['dias7','bronze','🔥','7 dias'],['etapa','ouro','⚑','Posto conquistado']];
const tema=()=>localStorage.getItem('mo_game_tema')==='neutro'?'neutro':'militar';
const names=()=>tema()==='neutro'?NEU:MIL;
const rankIdx=x=>{let r=0;LIM.forEach((l,i)=>{if(x>=l)r=i});return r};
const pad=n=>String(n).padStart(2,'0');
function defs(){if(document.getElementById('gm-defs'))return;
 document.body.insertAdjacentHTML('beforeend','<svg id="gm-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="gmGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8cffe6"/><stop offset=".5" stop-color="#3cf5cf"/><stop offset="1" stop-color="#1a9fc4"/></linearGradient><linearGradient id="gmSilver" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6faff"/><stop offset=".5" stop-color="#9fd8ee"/><stop offset="1" stop-color="#4d86a3"/></linearGradient><linearGradient id="gmBronze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd0ff"/><stop offset=".5" stop-color="#2f8fd0"/><stop offset="1" stop-color="#1f4a63"/></linearGradient><linearGradient id="gmSlate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1c26"/><stop offset="1" stop-color="#050d12"/></linearGradient></defs></svg>')}
const IA=' fill="url(#gmGold)" stroke="#022b27" stroke-width=".6"';
function star(cx,cy,r){let p='';for(let k=0;k<10;k++){const a=-Math.PI/2+k*Math.PI/5,q=k%2?r*.45:r;p+=(k?'L':'M')+(cx+q*Math.cos(a)).toFixed(1)+' '+(cy+q*Math.sin(a)).toFixed(1)}return '<path d="'+p+'Z"'+IA+'/>'}
function stars(n,r,y){const gap=n===2?14:11;let s='';for(let k=0;k<n;k++)s+=star(32+(k-(n-1)/2)*gap,y,r);return s}
const chev=y=>'<path d="M20 '+y+'l12 7 12-7v4.5l-12 7-12-7z"'+IA+'/>';
const bar=y=>'<rect x="22" y="'+y+'" width="20" height="2.6" rx="1"'+IA+'/>';
const dia=y=>'<path d="M32 '+y+'l6 8-6 8-6-8z"'+IA+'/>';
const INS=[
 ()=>dia(26),
 ()=>chev(26)+chev(33),
 ()=>chev(23)+chev(30)+chev(37),
 ()=>chev(21)+chev(28)+chev(35)+bar(44),
 ()=>chev(19)+chev(26)+chev(33)+bar(42)+bar(46.5),
 ()=>dia(20)+chev(38),
 ()=>stars(1,9,34),
 ()=>stars(2,7,34),
 ()=>stars(3,6,34),
 ()=>bar(22)+stars(1,10,35),
 ()=>bar(22)+stars(2,8,35),
 ()=>bar(22)+stars(3,7,35)];
function emblem(i,sz){
 const mid=tema()==='neutro'?'<text x="32" y="40" font-size="22" font-weight="800" fill="url(#gmGold)" text-anchor="middle">'+pad(i+1)+'</text>':INS[i]();
 return '<svg class="gm-hex" width="'+sz+'" height="'+sz+'" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 3l23 13v28L32 61 9 47V16z" fill="url(#gmSlate)" stroke="url(#gmGold)" stroke-width="2"/><path d="M32 8l18.5 10.5v25L32 56 13.5 43.5v-25z" fill="none" stroke="#3cf5cf" stroke-opacity=".3" stroke-width=".8"/>'+mid+'</svg>'}
function medal(tier,glyph,sz,on){
 const g=tier==='ouro'?'url(#gmGold)':tier==='prata'?'url(#gmSilver)':'url(#gmBronze)';
 return '<svg width="'+sz+'" height="'+sz+'" viewBox="0 0 64 64" style="opacity:'+(on?1:.35)+(on?';filter:drop-shadow(0 0 4px #3cf5cf66)':';filter:grayscale(1)')+'" aria-hidden="true"><path d="M32 6l22 12.5v27L32 58 10 45.5v-27z" fill="url(#gmSlate)" stroke="'+g+'" stroke-width="3"/><text x="32" y="40" font-size="22" text-anchor="middle" fill="'+g+'">'+glyph+'</text></svg>'}
function fmt(d){const x=new Date(d);return x.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})+' '+x.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}
function html(s,m,ev){
 const xp=s.xp||0,r=rankIdx(xp),N=names(),have=new Set(m.map(x=>x.medal));
 const next=r<LAST?LIM[r+1]:null;
 const pct=next?Math.max(0,Math.min(100,(xp-LIM[r])/(next-LIM[r])*100)):100;
 let h='<div class="gp-head"><a class="gp-back" href="index.html" aria-label="Voltar ao Painel Geral">←</a><div><div class="eyebrow">Método Ostensivo · Base 179</div><h1 class="gp-title">Painel de patente</h1></div></div>';
 h+='<section class="card gm-card"><div class="gm-top"><span class="eyebrow">Status do operador</span><button class="gm-tema" type="button">Tema: '+tema()+'</button></div><div class="gm-row"><div class="gm-emb">'+emblem(r,96)+'</div><div class="gm-info"><div class="gm-lvl">Nível '+pad(r+1)+' / '+LIM.length+'</div><div class="gm-rk">'+esc(N[r])+'</div><div class="gm-sub"><b class="num">'+xp+'</b> XP</div></div></div><div class="gm-bar"><i style="width:'+pct+'%"></i></div><div class="gm-between"><span class="gm-sub">'+(next?'Próxima patente: '+esc(N[r+1]):'Patente máxima')+'</span><span class="gm-sub">'+(next?'faltam '+(next-xp)+' XP':'')+'</span></div></section>';
 h+='<div class="gp-stats"><div class="gp-stat"><b class="num">'+(s.streak||0)+'</b><span>Sequência atual (dias)</span></div><div class="gp-stat"><b class="num">'+(s.best_streak||0)+'</b><span>Melhor sequência</span></div><div class="gp-stat"><b class="num">'+(s.steps_done||0)+'</b><span>Etapas concluídas</span></div></div>';
 h+='<section class="card gm-card"><div class="eyebrow" style="margin-bottom:8px">Escada de patentes</div>'+N.map((n,i)=>{const st=i<r?'done':i===r?'cur':'lock';return '<div class="gp-rk gp-'+st+'"><div class="gp-ri">'+emblem(i,40)+'</div><div class="gp-rn">'+esc(n)+'</div><div class="gp-rx num">'+LIM[i]+' XP</div></div>'}).join('')+'</section>';
 h+='<section class="card gm-card"><div class="eyebrow">Medalhas</div><div class="gp-meds">'+MEDALS.map(x=>{const on=have.has(x[0]);return '<div class="gp-med">'+medal(x[1],x[2],52,on)+'<b>'+esc(x[3])+'</b><small>'+(on?'Conquistada':'Bloqueada')+'</small></div>'}).join('')+'</div></section>';
 h+='<section class="card gm-card"><div class="eyebrow" style="margin-bottom:6px">Histórico recente</div>'+(ev.length?ev.map(e=>{const rev=e.kind==='revisao';const x=e.xp!=null?e.xp:((e.base||0)+(e.combo||0)+(e.prec||0)+(e.box_xp||0));const sub=fmt(e.started_at)+(rev?'':' · '+e.correct+' acertos · combo '+e.max_combo+' · '+Math.round(e.pct)+'%');return '<div class="gm-l"><span><b>'+(rev?'Revisão':'Operação')+'</b><br><span class="gm-sub">'+esc(sub)+'</span></span><span class="num">+'+x+' XP</span></div>'}).join(''):'<p class="muted compact">Nenhuma operação registrada.</p>')+'</section>';
 return h}
let D=null;
function paint(){root.innerHTML=html(D.s,D.m,D.e);const b=root.querySelector('.gm-tema');
 if(b)b.onclick=()=>{localStorage.setItem('mo_game_tema',tema()==='militar'?'neutro':'militar');paint()}}
async function load(){
 defs();root.innerHTML='<p class="muted">Carregando painel…</p>';
 try{
  const c=mk();
  const [s,m,e]=await Promise.all([c.from('mo_game_state').select('*').maybeSingle(),c.from('mo_game_medals').select('medal,tier'),c.from('mo_game_events').select('*').order('started_at',{ascending:false}).limit(15)]);
  if(s.error)throw s.error;if(m.error)throw m.error;if(e.error)throw e.error;
  D={s:s.data||{xp:0,streak:0,best_streak:0,steps_done:0},m:m.data||[],e:e.data||[]};
  paint();
 }catch(err){root.innerHTML='<p class="muted">Painel indisponível: '+esc(err&&err.message||err)+'</p><p><a href="index.html">Voltar ao Painel Geral</a></p>'}}
load();
})();
