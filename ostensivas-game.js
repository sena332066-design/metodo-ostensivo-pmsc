/* Gamificação — etapa 1. Complemento do Questões Ostensivas.
   Lê mo_game_state, mo_game_events e mo_game_medals e chama mo_game_recalc depois da homologação.
   Não altera dados do app: toda falha é silenciosa e não interfere na gravação do bloco. */
(function(){
'use strict';
if(!window.supabase||!window.MO_CONFIG)return;
const root=document.getElementById('oq');if(!root)return;
/* Cliente próprio, sem sessão: lê o token que o app já mantém e nunca renova nem grava sessão, para não competir com o cliente principal. */
function tok(){try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^sb-.*-auth-token$/.test(k)){const v=JSON.parse(localStorage.getItem(k));return(v&&(v.access_token||(v.currentSession&&v.currentSession.access_token)))||null}}}catch(e){}return null}
function mk(){const t=tok();if(!t)throw new Error('sem sessão');
 return supabase.createClient(window.MO_CONFIG.url,window.MO_CONFIG.publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{Authorization:'Bearer '+t}}})}
const cl={rpc:(...a)=>mk().rpc(...a),from:(...a)=>mk().from(...a)};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const RM=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
const LIM=[0,500,1500,3000,5000,8000];
const T={
 militar:{ranks:['Soldado','Cabo','Sargento','Subtenente','Tenente','Capitão'],op:'Operação concluída',rev:'Revisão concluída',box:'Suprimento',open:'Abrir suprimento',sk:'dias de serviço seguidos',next:'Próxima patente',max:'Patente máxima',promo:'Promoção',
  medals:{primeira:'Primeira operação',combo8:'Combo 8',p95x3:'95% em 3',dias7:'7 dias',etapa:'Posto conquistado'}},
 neutro:{ranks:['Iniciante','Aprendiz','Intermediário','Avançado','Especialista','Mestre'],op:'Bateria concluída',rev:'Revisão concluída',box:'Recompensa',open:'Abrir recompensa',sk:'dias seguidos',next:'Próximo nível',max:'Nível máximo',promo:'Novo nível',
  medals:{primeira:'Primeira bateria',combo8:'Combo 8',p95x3:'95% em 3',dias7:'7 dias',etapa:'Etapa concluída'}}};
const MEDALS=[['primeira','bronze','★'],['combo8','prata','⚡'],['p95x3','ouro','◎'],['dias7','bronze','🔥'],['etapa','ouro','⚑']];
const tema=()=>localStorage.getItem('mo_game_tema')==='neutro'?'neutro':'militar';
const rankIdx=x=>{let r=0;LIM.forEach((l,i)=>{if(x>=l)r=i});return r};
function defs(){if(document.getElementById('gm-defs'))return;
 document.body.insertAdjacentHTML('beforeend','<svg id="gm-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="gmGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe49a"/><stop offset=".5" stop-color="#ffc400"/><stop offset="1" stop-color="#b98a00"/></linearGradient><linearGradient id="gmSilver" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1f1f4"/><stop offset=".5" stop-color="#b8b8c0"/><stop offset="1" stop-color="#76767e"/></linearGradient><linearGradient id="gmBronze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0b98a"/><stop offset=".5" stop-color="#c47a3c"/><stop offset="1" stop-color="#7d4a1f"/></linearGradient><linearGradient id="gmSlate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2c30"/><stop offset="1" stop-color="#1c1c1f"/></linearGradient></defs></svg>')}
function emblem(i,sz){
 const chev=i===0?'<path d="M32 22l3.2 6.6 7.2 1-5.2 5 1.2 7.2L32 38.4l-6.4 3.4 1.2-7.2-5.2-5 7.2-1z" fill="url(#gmGold)" stroke="#6b5200" stroke-width=".8"/>':Array.from({length:Math.min(i,4)},(_,k)=>'<path d="M20 '+(24+k*7)+'l12 7 12-7v5l-12 7-12-7z" fill="url(#gmGold)" stroke="#6b5200" stroke-width=".7"/>').join('');
 const num=tema()==='neutro'?'<text x="32" y="40" font-size="24" font-weight="800" fill="url(#gmGold)" text-anchor="middle" stroke="#6b5200" stroke-width=".6">'+(i+1)+'</text>':chev;
 return '<svg width="'+sz+'" height="'+sz+'" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 4l22 8v18c0 14-9 24-22 30C19 54 10 44 10 30V12z" fill="url(#gmSlate)" stroke="url(#gmGold)" stroke-width="2.4"/>'+num+'</svg>'}
function medal(tier,glyph,sz,on){
 const g=tier==='ouro'?'url(#gmGold)':tier==='prata'?'url(#gmSilver)':'url(#gmBronze)';
 return '<svg width="'+sz+'" height="'+sz+'" viewBox="0 0 64 64" style="opacity:'+(on?1:.35)+(on?'':';filter:grayscale(1)')+'" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="url(#gmSlate)" stroke="'+g+'" stroke-width="3.5"/><text x="32" y="40" font-size="22" text-anchor="middle" fill="'+g+'">'+glyph+'</text></svg>'}
async function fetchAll(rc){
 if(rc){const r=await cl.rpc('mo_game_recalc');if(r.error)throw r.error}
 const [s,m]=await Promise.all([cl.from('mo_game_state').select('*').maybeSingle(),cl.from('mo_game_medals').select('medal,tier')]);
 if(s.error)throw s.error;
 return{s:s.data||{xp:0,streak:0,best_streak:0,steps_done:0},m:m.data||[]}}
function progress(xp){const r=rankIdx(xp),t=T[tema()];
 if(r===5)return{label:t.max,left:'',pct:100};
 const a=LIM[r],b=LIM[r+1];return{label:t.next+': '+t.ranks[r+1],left:'faltam '+(b-xp)+' XP',pct:Math.max(0,Math.min(100,(xp-a)/(b-a)*100))}}
function homeHtml(d){
 const t=T[tema()],xp=d.s.xp||0,r=rankIdx(xp),p=progress(xp),have=new Set(d.m.map(x=>x.medal));
 return '<div class="gm-top"><span class="eyebrow">Patente e sequência</span><button class="gm-tema" type="button">Tema: '+tema()+'</button></div>'
 +'<div class="gm-row"><div class="gm-emb">'+emblem(r,64)+'</div><div class="gm-info"><div class="gm-rk">'+esc(t.ranks[r])+'</div><div class="gm-sub"><b class="num">'+xp+'</b> XP · 🔥 '+(d.s.streak||0)+' '+t.sk+'</div></div></div>'
 +'<div class="gm-bar"><i style="width:'+p.pct+'%"></i></div><div class="gm-between"><span class="gm-sub">'+esc(p.label)+'</span><span class="gm-sub">'+p.left+'</span></div>'
 +'<div class="gm-medals">'+MEDALS.map(m=>'<div class="gm-medal" title="'+esc(t.medals[m[0]])+'">'+medal(m[1],m[2],40,have.has(m[0]))+'<small>'+esc(t.medals[m[0]])+'</small></div>').join('')+'</div>'}
let lastHome=null;
async function renderHome(){
 defs();
 const el=document.createElement('section');el.className='card gm-card';el.id='gm-home';el.innerHTML='<p class="muted compact">Carregando patente…</p>';
 const h=root.querySelector('.oq-head');if(!h)return;h.insertAdjacentElement('afterend',el);
 try{lastHome=await fetchAll(true);el.innerHTML=homeHtml(lastHome);wireTema(el)}
 catch(e){el.innerHTML='<p class="muted compact">Gamificação indisponível: '+esc(e&&e.message||e)+'</p>';console.warn('gamificação (início):',e&&e.message||e)}}
function wireTema(el){const b=el.querySelector('.gm-tema');if(!b)return;
 b.onclick=()=>{localStorage.setItem('mo_game_tema',tema()==='militar'?'neutro':'militar');el.innerHTML=homeHtml(lastHome);wireTema(el)}}
function count(el,to){if(RM){el.textContent=to;return}const t0=performance.now();(function f(t){const k=Math.min(1,(t-t0)/900);el.textContent=Math.round(to*(1-Math.pow(1-k,3)));if(k<1)requestAnimationFrame(f)})(t0)}
async function renderResult(hm){
 defs();
 const sec=hm.closest('section');if(!sec)return;
 const el=document.createElement('section');el.id='gm-res';el.className='gm-res';el.innerHTML='<div class="card"><p class="muted compact">Calculando XP…</p></div>';
 sec.insertAdjacentElement('afterend',el);
 try{
  const prev=await cl.from('mo_game_state').select('xp,steps_done').maybeSingle();
  const px=(prev.data&&prev.data.xp)||0,ps=(prev.data&&prev.data.steps_done)||0;
  const d=await fetchAll(true);
  const ev=await cl.from('mo_game_events').select('*').order('started_at',{ascending:false}).limit(1).maybeSingle();
  const e=ev.data,t=T[tema()],nx=d.s.xp||0,delta=Math.max(0,nx-px),r0=rankIdx(px),r1=rankIdx(nx),p=progress(nx);
  const conq=(d.s.steps_done||0)>ps?200:0;
  const rev=e&&e.kind==='revisao';
  let h='';
  if(r1>r0)h+='<div class="gm-promo"><div class="eyebrow">'+t.promo+'</div><div class="gm-rk">'+esc(t.ranks[r1])+'</div></div>';
  h+='<div class="card gm-hero"><div class="gm-embbig">'+emblem(r1,84)+'</div><div class="gm-rk">'+esc(t.ranks[r1])+'</div><div class="gm-xpbig">+<span id="gm-n">0</span><small> XP</small></div><div class="gm-sub">'+(rev?t.rev:t.op)+' · total '+nx+' XP · 🔥 '+(d.s.streak||0)+' '+t.sk+'</div><div class="gm-bar"><i id="gm-pb" style="width:0"></i></div><div class="gm-between"><span class="gm-sub">'+esc(p.label)+'</span><span class="gm-sub">'+p.left+'</span></div></div>';
  if(e){
   const L=[];
   if(!rev){L.push(['Acertos ('+e.correct+' × 10)',e.base]);L.push(['Bônus de combo (máx. '+e.max_combo+')',e.combo]);L.push(['Bônus de precisão ('+Math.round(e.pct)+'%)',e.prec]);if(e.box_xp)L.push([t.box,e.box_xp])}
   else L.push(['Bloco de revisão',e.xp]);
   if(conq)L.push(['Etapa do ciclo concluída',conq]);
   h+='<div class="card"><div class="eyebrow" style="margin-bottom:8px">Como o XP foi calculado</div>'+L.map(x=>'<div class="gm-l"><span>'+esc(x[0])+'</span><span class="num">'+(x[1]?'+'+x[1]:'—')+'</span></div>').join('')+'<div class="gm-l gm-tot"><span>Total</span><span class="num">+'+delta+' XP</span></div></div>';
   if(!rev&&e.box)h+='<div class="gm-crate" id="gm-crate"><div class="eyebrow">'+t.box+' disponível</div><div style="font-size:32px;margin:6px 0">🎁</div><button class="primary" type="button" id="gm-open">'+t.open+'</button></div>'}
  el.innerHTML=h;
  const gn=el.querySelector('#gm-n');if(gn)count(gn,delta);setTimeout(()=>{const b=el.querySelector('#gm-pb');if(b)b.style.width=p.pct+'%'},60);
  const ob=el.querySelector('#gm-open');
  if(ob)ob.onclick=()=>{const c=el.querySelector('#gm-crate');if(!c)return;c.classList.add('open');c.innerHTML='<div class="eyebrow">'+t.box+' aberto</div><div class="gm-res-t">'+(e.box==='xp'?'+'+e.box_xp+' XP extras':e.box==='selo'?'Selo comum desbloqueado':'Selo raro desbloqueado')+'</div>'}
 }catch(err){el.remove();console.warn('gamificação (resultado):',err&&err.message||err)}}
function tick(){
 if(root.querySelector('.oq-grid')&&!document.getElementById('gm-home')&&!root.dataset.gmBusy){root.dataset.gmBusy='1';renderHome().finally(()=>{delete root.dataset.gmBusy})}
 const hm=document.getElementById('hm');
 if(hm&&hm.classList.contains('oq-ok')&&/^Bloco homologado/.test(hm.textContent)&&!document.getElementById('gm-res')&&!root.dataset.gmRes){root.dataset.gmRes='1';renderResult(hm).finally(()=>{setTimeout(()=>{delete root.dataset.gmRes},500)})}}
new MutationObserver(tick).observe(root,{childList:true,subtree:true,characterData:true});
tick();
})();
