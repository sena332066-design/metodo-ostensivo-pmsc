/* Navegação, atalho "Abrir questões" e aviso do teto de 20 no painel, sem alterar app.js. */
(function(){
 function nav(){const n=document.getElementById('nav');if(!n)return;
  if(!n.querySelector('[data-oq]')){
   const b=document.createElement('button');b.type='button';b.setAttribute('data-oq','1');
   b.innerHTML='<span class="glyph"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 4h6l1 2h3v14H5V6h3zM9 12l2 2 4-4"/></svg></span><span>Questões Ostensivas</span>';
   b.addEventListener('click',()=>{location.href='ostensivas.html'});n.appendChild(b)}
  if(!n.querySelector('[data-gp]')){
   const g=document.createElement('button');g.type='button';g.setAttribute('data-gp','1');
   g.innerHTML='<span class="glyph"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/></svg></span><span>Painel de Graduações</span>';
   g.addEventListener('click',()=>{location.href='gamificacao.html'});n.appendChild(g)}}
 function atalho(){document.querySelectorAll('button[data-theory]').forEach(t=>{const n=t.nextElementSibling;if(n&&n.hasAttribute('data-oq-q'))return;
  const q=document.createElement('button');q.type='button';q.className=t.className;q.style.marginTop='8px';q.setAttribute('data-oq-q','1');q.textContent='Abrir questões';
  q.addEventListener('click',()=>{location.href='ostensivas.html?assunto='+encodeURIComponent(t.getAttribute('data-theory'))});t.after(q)})}
 function run(){nav();atalho()}
 new MutationObserver(run).observe(document.documentElement,{childList:true,subtree:true});run();
 // aviso: banco de recuperação ou reforço no teto de 20
 const LIM=20;let cl=null,busy=false;
 function box(msgs){
  let e=document.getElementById('oq-aviso');
  if(!msgs.length){if(e)e.remove();return}
  const main=document.querySelector('main');if(!main)return;
  if(!e){e=document.createElement('div');e.id='oq-aviso';e.setAttribute('role','alert');
   e.style.cssText='margin:0 0 14px;padding:14px;border:1px solid #ff4d4f;border-left-width:6px;border-radius:8px;background:rgba(255,77,79,.12);color:#fff';
   main.insertBefore(e,main.firstChild)}
  e.innerHTML='';
  const t=document.createElement('b');t.textContent='Resolva agora';e.appendChild(t);
  msgs.forEach(m=>{const p=document.createElement('p');p.style.margin='6px 0 0';p.textContent=m;e.appendChild(p)});
  const b=document.createElement('button');b.type='button';b.className='primary';b.style.marginTop='10px';b.textContent='Fazer bloco obrigatório';
  b.addEventListener('click',()=>{location.href='ostensivas.html'});e.appendChild(b)}
 async function aviso(){
  const app=document.getElementById('app');if(busy||!app||app.hidden||!window.supabase||!window.MO_CONFIG)return;
  busy=true;
  try{
   cl=cl||supabase.createClient(window.MO_CONFIG.url,window.MO_CONFIG.publishableKey);
   const s=await cl.auth.getSession();if(!s.data.session){box([]);return}
   const [rec,nec,ref]=await Promise.all([cl.from('mo_recuperacao').select('question_id').eq('pendente',true),cl.from('mo_reforco_necessidade').select('necessidades'),cl.from('mo_reforco_pendente').select('question_id')]);
   if(rec.error||nec.error||ref.error)return;
   const nr=rec.data.length,nf=nec.data.reduce((a,x)=>a+x.necessidades,0),m=[];
   if(nr>=LIM)m.push('O Banco Recuperação chegou a '+nr+' (teto '+LIM+'). Resolva o bloco de recuperação agora; os blocos novos ficam bloqueados até lá.');
   if(nf>=LIM&&ref.data.length>0)m.push('O Banco Reforço chegou a '+nf+' (teto '+LIM+'). Resolva o bloco de reforço agora; os blocos novos ficam bloqueados até lá.');
   box(m)
  }catch(x){}finally{busy=false}}
 setTimeout(aviso,1500);setInterval(aviso,30000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)aviso()});
})();
