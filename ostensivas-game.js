/* Gamificação — graduações reais da PMSC e visual HUD. Complemento do Questões Ostensivas.
   Lê mo_game_state, mo_game_events e mo_game_medals e chama mo_game_recalc depois da homologação.
   Não altera dados do app: toda falha é silenciosa e não interfere na gravação do bloco. */
(function(){
'use strict';
if(!window.supabase||!window.MO_CONFIG)return;
const root=document.getElementById('oq');if(!root)return;
function tok(){try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^sb-.*-auth-token$/.test(k)){const v=JSON.parse(localStorage.getItem(k));return(v&&(v.access_token||(v.currentSession&&v.currentSession.access_token)))||null}}}catch(e){}return null}
function mk(){const t=tok();if(!t)throw new Error('sem sessão');
 return supabase.createClient(window.MO_CONFIG.url,window.MO_CONFIG.publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{Authorization:'Bearer '+t}}})}
const cl={rpc:(...a)=>mk().rpc(...a),from:(...a)=>mk().from(...a)};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const RM=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
const LIM=window.MO_GAME_LIM||[0,2000,5000,9000,15000,23000,33000,46000,62000,82000,106000,136000];
const LAST=LIM.length-1;
const T={
 militar:{ranks:['Soldado','Cabo','3º Sargento','2º Sargento','1º Sargento','Subtenente','2º Tenente','1º Tenente','Capitão','Major','Tenente-Coronel','Coronel'],op:'Operação concluída',rev:'Revisão concluída',box:'Suprimento',open:'Abrir suprimento',sk:'dias de serviço seguidos',next:'Próxima graduação',max:'Graduação máxima',promo:'Promoção',
  medals:{primeira:'Primeira operação',combo8:'Combo 8',p95x3:'95% em 3',dias7:'7 dias',etapa:'Posto conquistado'}},
 neutro:{ranks:['Iniciante','Aprendiz','Praticante','Competente','Proficiente','Avançado','Especialista','Veterano','Elite','Mestre','Grão-mestre','Lenda'],op:'Bateria concluída',rev:'Revisão concluída',box:'Recompensa',open:'Abrir recompensa',sk:'dias seguidos',next:'Próximo nível',max:'Nível máximo',promo:'Novo nível',
  medals:{primeira:'Primeira bateria',combo8:'Combo 8',p95x3:'95% em 3',dias7:'7 dias',etapa:'Etapa concluída'}}};
const MEDALS=[['primeira','bronze','★'],['combo8','prata','⚡'],['p95x3','ouro','◎'],['dias7','bronze','🔥'],['etapa','ouro','⚑']];
const tema=()=>localStorage.getItem('mo_game_tema')==='neutro'?'neutro':'militar';
const rankIdx=x=>{let r=0;LIM.forEach((l,i)=>{if(x>=l)r=i});return r};
const pad=n=>String(n).padStart(2,'0');
function defs(){if(document.getElementById('gm-defs'))return;
 document.body.insertAdjacentHTML('beforeend','<svg id="gm-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="gmGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8cffe6"/><stop offset=".5" stop-color="#3cf5cf"/><stop offset="1" stop-color="#1a9fc4"/></linearGradient><linearGradient id="gmSilver" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6faff"/><stop offset=".5" stop-color="#9fd8ee"/><stop offset="1" stop-color="#4d86a3"/></linearGradient><linearGradient id="gmBronze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd0ff"/><stop offset=".5" stop-color="#2f8fd0"/><stop offset="1" stop-color="#1f4a63"/></linearGradient><linearGradient id="gmSlate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1c26"/><stop offset="1" stop-color="#050d12"/></linearGradient></defs></svg>')}
/* Insígnias conforme o Regulamento de Uniformes da PMSC: divisas laranja (graduações) e estrelas douradas (oficiais). */
const OR='#f28c28',GD='#e3b341';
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
 const mid=tema()==='neutro'?'<text x="32" y="40" font-size="22" font-weight="800" fill="#8cffe6" text-anchor="middle">'+pad(i+1)+'</text>':INS[i]();
 return '<svg class="gm-ins" width="'+sz+'" height="'+sz+'" viewBox="0 0 64 64" aria-hidden="true">'+mid+'</svg>'}
function medal(tier,glyph,sz,on){
 const g=tier==='ouro'?'url(#gmGold)':tier==='prata'?'url(#gmSilver)':'url(#gmBronze)';
 return '<svg width="'+sz+'" height="'+sz+'" viewBox="0 0 64 64" style="opacity:'+(on?1:.35)+(on?'':';filter:grayscale(1)')+'" aria-hidden="true"><path d="M32 6l22 12.5v27L32 58 10 45.5v-27z" fill="url(#gmSlate)" stroke="'+g+'" stroke-width="3"/><text x="32" y="40" font-size="22" text-anchor="middle" fill="'+g+'">'+glyph+'</text></svg>'}
async function fetchAll(rc){
 if(rc){const r=await cl.rpc('mo_game_recalc');if(r.error)throw r.error}
 const [s,m]=await Promise.all([cl.from('mo_game_state').select('*').maybeSingle(),cl.from('mo_game_medals').select('medal,tier')]);
 if(s.error)throw s.error;
 return{s:s.data||{xp:0,streak:0,best_streak:0,steps_done:0},m:m.data||[]}}
function progress(xp){const r=rankIdx(xp),t=T[tema()];
 if(r===LAST)return{label:t.max,left:'',pct:100};
 const a=LIM[r],b=LIM[r+1];return{label:t.next+': '+t.ranks[r+1],left:'faltam '+(b-xp)+' XP',pct:Math.max(0,Math.min(100,(xp-a)/(b-a)*100))}}
function homeHtml(d){
 const t=T[tema()],xp=d.s.xp||0,r=rankIdx(xp),p=progress(xp),have=new Set(d.m.map(x=>x.medal));
 const circ=tema()==='militar'?' · '+(r<=5?'Graduações':'Oficiais'):'';
 return '<div class="gm-top"><span class="eyebrow">Graduação e sequência</span><button class="gm-tema" type="button">Tema: '+tema()+'</button></div>'
 +'<div class="gm-row"><div class="gm-emb">'+emblem(r,76)+'</div><div class="gm-info"><div class="gm-lvl">Nível '+pad(r+1)+' / '+LIM.length+circ+'</div><div class="gm-rk">'+esc(t.ranks[r])+'</div><div class="gm-sub"><b class="num">'+xp+'</b> XP · 🔥 '+(d.s.streak||0)+' '+t.sk+'</div></div></div>'
 +'<div class="gm-bar"><i style="width:'+p.pct+'%"></i></div><div class="gm-between"><span class="gm-sub">'+esc(p.label)+'</span><span class="gm-sub">'+p.left+'</span></div>'
 +'<div class="gm-medals">'+MEDALS.map(m=>'<div class="gm-medal" title="'+esc(t.medals[m[0]])+'">'+medal(m[1],m[2],40,have.has(m[0]))+'<small>'+esc(t.medals[m[0]])+'</small></div>').join('')+'</div>'}
let lastHome=null;
async function renderHome(){
 defs();
 const el=document.createElement('section');el.className='card gm-card';el.id='gm-home';el.innerHTML='<p class="muted compact">Carregando graduação…</p>';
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
  const conq=(d.s.steps_done||0)>ps?80:0;
  const rev=e&&e.kind==='revisao';
  let h='';
  if(r1>r0)h+='<div class="gm-promo"><div class="eyebrow">'+t.promo+'</div><div class="gm-rk">'+esc(t.ranks[r1])+'</div></div>';
  h+='<div class="card gm-hero"><div class="gm-embbig">'+emblem(r1,92)+'</div><div class="gm-lvl">Nível '+pad(r1+1)+' / '+LIM.length+'</div><div class="gm-rk">'+esc(t.ranks[r1])+'</div><div class="gm-xpbig">+<span id="gm-n">0</span><small> XP</small></div><div class="gm-sub">'+(rev?t.rev:t.op)+' · total '+nx+' XP · 🔥 '+(d.s.streak||0)+' '+t.sk+'</div><div class="gm-bar"><i id="gm-pb" style="width:0"></i></div><div class="gm-between"><span class="gm-sub">'+esc(p.label)+'</span><span class="gm-sub">'+p.left+'</span></div></div>';
  if(e){
   const L=[];
   if(!rev){L.push(['Acertos ('+e.correct+' certas)',e.base]);L.push(['Bônus de bateria perfeita',e.combo]);L.push(['Bônus de precisão ('+Math.round(e.pct)+'%)',e.prec]);if(e.box_xp)L.push([t.box,e.box_xp])}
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
