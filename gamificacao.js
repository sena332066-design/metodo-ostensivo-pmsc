/* Painel de Graduações. Somente leitura: lê mo_game_state, mo_game_medals e mo_game_events. */
(function(){
'use strict';
const root=document.getElementById('gp');
if(!root||!window.supabase||!window.MO_CONFIG)return;
const sessionClient=window.MO_SESSION_CLIENT||(window.MO_SESSION_CLIENT=window.supabase.createClient(window.MO_CONFIG.url,window.MO_CONFIG.publishableKey,{auth:{detectSessionInUrl:false}}));
function mk(){return sessionClient}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LIM=window.MO_GAME_LIM||[0,2000,5000,9000,15000,23000,33000,46000,62000,82000,106000,136000];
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
/* Insígnias conforme o Regulamento de Uniformes da PMSC: divisas laranja (graduações) e estrelas douradas (oficiais). */
const OR='#F57C00',GD='#FFB74D';
const dv=y=>'<polyline points="18,'+(y+14)+' 32,'+y+' 46,'+(y+14)+'" fill="none" stroke="'+OR+'" stroke-width="4.2" stroke-linejoin="miter"/>';
function st(cx,r,n,k){let p='';for(let j=0;j<n*2;j++){const a=-Math.PI/2+j*Math.PI/n,q=j%2?r*k:r;p+=(j?'L':'M')+(cx+q*Math.cos(a)).toFixed(1)+' '+(32+q*Math.sin(a)).toFixed(1)}return '<path d="'+p+'Z" fill="'+GD+'"/>'}
const s4=(x,r)=>st(x,r,4,.36),s8=(x,r)=>st(x,r,8,.62);
const INS=[
 ()=>dv(25),
 ()=>dv(22)+dv(30),
 ()=>dv(15)+dv(23)+dv(31),
 ()=>dv(9)+dv(17)+dv(25)+dv(38),
 ()=>dv(7)+dv(15)+dv(23)+dv(36)+dv(44),
 ()=>'<polygon points="32,16 52,50.6 12,50.6" fill="none" stroke="'+GD+'" stroke-width="4.5" stroke-linejoin="miter"/>',
 ()=>s4(32,13),
 ()=>s4(22,11)+s4(42,11),
 ()=>s4(14,9)+s4(32,9)+s4(50,9),
 ()=>s8(14,10)+s4(32,9)+s4(50,9),
 ()=>s8(14,10)+s8(32,10)+s4(50,9),
 ()=>s8(14,10)+s8(32,10)+s8(50,10)];
function emblem(i,sz){
 const mid=tema()==='neutro'?'<text x="32" y="40" font-size="22" font-weight="800" fill="#F3F5F7" text-anchor="middle">'+pad(i+1)+'</text>':INS[i]();
 return '<svg class="gm-ins" width="'+sz+'" height="'+sz+'" viewBox="0 0 64 64" aria-hidden="true">'+mid+'</svg>'}
function medal(tier,glyph,sz,on){
 const g=tier==='ouro'?'url(#gmGold)':tier==='prata'?'url(#gmSilver)':'url(#gmBronze)';
 return '<svg width="'+sz+'" height="'+sz+'" viewBox="0 0 64 64" style="opacity:'+(on?1:.35)+(on?'':';filter:grayscale(1)')+'" aria-hidden="true"><path d="M32 6l22 12.5v27L32 58 10 45.5v-27z" fill="url(#gmSlate)" stroke="'+g+'" stroke-width="3"/><text x="32" y="40" font-size="22" text-anchor="middle" fill="'+g+'">'+glyph+'</text></svg>'}
function fmt(d){const x=new Date(d);return x.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})+' '+x.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}
function html(s,m,ev){
 const xp=s.xp||0,r=rankIdx(xp),N=names(),have=new Set(m.map(x=>x.medal));
 const next=r<LAST?LIM[r+1]:null;
 const pct=next?Math.max(0,Math.min(100,(xp-LIM[r])/(next-LIM[r])*100)):100;
 let h='<div class="gp-head"><a class="gp-back" href="index.html" aria-label="Voltar ao Painel Geral">←</a><div><h1 class="gp-title">Graduações</h1></div></div>';
 h+='<section class="card gm-card"><div class="gm-top"><span class="eyebrow">Status do operador</span><button class="gm-tema" type="button">Tema: '+tema()+'</button></div><div class="gm-row"><div class="gm-emb">'+emblem(r,96)+'</div><div class="gm-info"><div class="gm-lvl">Nível '+pad(r+1)+' / '+LIM.length+'</div><div class="gm-rk">'+esc(N[r])+'</div><div class="gm-sub"><b class="num">'+esc(xp)+'</b> XP</div></div></div><div class="gm-bar"><i style="width:'+pct+'%"></i></div><div class="gm-between"><span class="gm-sub">'+(next?'Próxima graduação: '+esc(N[r+1]):'Graduação máxima')+'</span><span class="gm-sub">'+(next?'faltam '+(next-xp)+' XP':'')+'</span></div></section>';
 h+='<div class="gp-stats"><div class="gp-stat"><b class="num">'+esc((s.streak||0))+'</b><span>Sequência atual (dias)</span></div><div class="gp-stat"><b class="num">'+esc((s.best_streak||0))+'</b><span>Melhor sequência</span></div><div class="gp-stat"><b class="num">'+esc((s.steps_done||0))+'</b><span>Etapas concluídas</span></div></div>';
 h+='<section class="card gm-card" data-mo-fold="gp-ladder" data-mo-fold-default="closed"><div class="eyebrow" style="margin-bottom:8px">Escada de graduações</div>'+N.map((n,i)=>{const st=i<r?'done':i===r?'cur':'lock';return '<div class="gp-rk gp-'+st+'"><div class="gp-ri">'+emblem(i,40)+'</div><div class="gp-rn">'+esc(n)+'</div><div class="gp-rx num">'+LIM[i]+' XP</div></div>'}).join('')+'</section>';
 h+='<section class="card gm-card" data-mo-fold="gp-medals"><div class="eyebrow">Medalhas</div><div class="gp-meds">'+MEDALS.map(x=>{const on=have.has(x[0]);return '<div class="gp-med">'+medal(x[1],x[2],52,on)+'<b>'+esc(x[3])+'</b><small>'+(on?'Conquistada':'Bloqueada')+'</small></div>'}).join('')+'</div></section>';
 h+='<section class="card gm-card" data-mo-fold="gp-history" data-mo-fold-default="closed"><div class="eyebrow" style="margin-bottom:6px">Histórico recente</div>'+(ev.length?ev.map(e=>{const rev=e.kind==='revisao';const x=e.xp!=null?e.xp:((e.base||0)+(e.combo||0)+(e.prec||0)+(e.box_xp||0));const sub=fmt(e.started_at)+(rev?'':' · '+e.correct+' acertos · combo '+e.max_combo+' · '+Math.round(e.pct)+'%');return '<div class="gm-l"><span><b>'+(rev?'Revisão':'Operação')+'</b><br><span class="gm-sub">'+esc(sub)+'</span></span><span class="num">+'+esc(x)+' XP</span></div>'}).join(''):'<p class="muted compact">Nenhuma operação registrada.</p>')+'</section>';
 return h}
let D=null;
function paint(){root.innerHTML=html(D.s,D.m,D.e);const b=root.querySelector('.gm-tema');
 if(b)b.onclick=()=>{localStorage.setItem('mo_game_tema',tema()==='militar'?'neutro':'militar');paint()}}
async function load(){
 defs();if(window.MO_MOTION)MO_MOTION.skeleton(root,'Carregando painel…');else root.innerHTML='<p class="muted">Carregando painel…</p>';
 try{
  const c=mk();const session=await c.auth.getSession();if(session.error||!session.data.session)throw Error('Entre no Painel Geral para consultar a gamificação.');
  const day=d=>{const t=new Date(d);return Number.isFinite(+t)?new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'America/Sao_Paulo'}).format(t):null};
  const read=()=>Promise.all([c.from('mo_game_state').select('*').maybeSingle(),c.from('mo_game_medals').select('medal,tier'),c.from('mo_game_events').select('*').order('started_at',{ascending:false}).limit(15)]);
  let [s,m,e]=await read();
  if(s.error)throw s.error;if(m.error)throw m.error;if(e.error)throw e.error;
  if(!s.data||day(s.data.updated_at)!==day(Date.now())){
   const refreshed=await c.rpc('mo_game_recalc');if(refreshed.error)throw refreshed.error;
   [s,m,e]=await read();if(s.error)throw s.error;if(m.error)throw m.error;if(e.error)throw e.error;
  }
  D={s:s.data||{xp:0,streak:0,best_streak:0,steps_done:0},m:m.data||[],e:e.data||[]};
  paint();
 }catch(err){root.innerHTML='<p class="muted">Painel indisponível: '+esc(err&&err.message||err)+'</p><p><a href="index.html">Voltar ao Painel Geral</a></p>'}}
load();
})();
