/* Leitor de Aulas Ostensivas: mesmas classes editoriais e escala tipográfica ORO. */
(function(){
'use strict';
let active=null;
const allowed=new Set(['P','H2','H3','H4','STRONG','B','EM','I','DIV','SECTION','UL','OL','LI','BLOCKQUOTE','A','BR','TABLE','THEAD','TBODY','TR','TH','TD','FIGURE','FIGCAPTION','IMG']);
const origins=new Set(['https://planalto.gov.br','https://www.planalto.gov.br','https://www2.camara.leg.br','https://normas.leg.br']);
const mediaBase=new URL('./',document.currentScript?.src||document.baseURI);
function safeBody(html){
 const src=document.createElement('template'),f=document.createDocumentFragment();src.innerHTML=String(html);
 function copy(n,to){
  if(n.nodeType===3){to.append(document.createTextNode(n.textContent));return}
  if(n.nodeType!==1||n.namespaceURI!=='http://www.w3.org/1999/xhtml'||!allowed.has(n.tagName))return;
  const x=document.createElement(n.tagName.toLowerCase());
  if(n.tagName==='IMG'){
   const path=n.getAttribute('src')||'',alt=(n.getAttribute('alt')||'').trim(),w=Number(n.getAttribute('width')),h=Number(n.getAttribute('height'));
   if(!/^aulas-media\/[0-9]{3}-v[0-9]+-[a-z0-9-]{1,60}\.(?:svg|png|webp|jpg|jpeg)$/.test(path)||!alt||alt.length>500||!Number.isInteger(w)||!Number.isInteger(h)||w<100||w>1600||h<100||h>1600){if(alt)to.append(document.createTextNode(alt.slice(0,500)));return}
   const u=new URL(path,mediaBase);if(u.origin!==mediaBase.origin||!u.pathname.startsWith(mediaBase.pathname+'aulas-media/')){to.append(document.createTextNode(alt));return}
   x.alt=alt;x.width=w;x.height=h;x.loading='lazy';x.decoding='async';x.referrerPolicy='no-referrer';x.className='mo-lesson-image';
   x.addEventListener('error',()=>{const fallback=document.createElement('p');fallback.className='oro-note';fallback.textContent='Ilustração indisponível: '+alt;x.replaceWith(fallback)},{once:true});x.src=u.href;to.append(x);return;
  }
  const classes=String(n.className||'').split(/\s+/).filter(c=>['oro-reading-card','oro-reading-summary','oro-note'].includes(c));if(classes.length)x.className=classes.join(' ');
  if(n.tagName==='A'){try{const u=new URL(n.getAttribute('href'));if(origins.has(u.origin)&&!u.username&&!u.password){x.href=u.href;x.target='_blank';x.rel='noopener noreferrer'}}catch{}}
  Array.from(n.childNodes).forEach(k=>copy(k,x));to.append(x);
 }
 Array.from(src.content.childNodes).forEach(n=>copy(n,f));return f;
}
const el=(t,c,v)=>{const n=document.createElement(t);if(c)n.className=c;if(v!==undefined)n.textContent=v;return n};
function close(notify=true){const s=active;if(!s)return;active=null;s.savePosition?.();s.deactivate?.();s.observer?.disconnect();window.removeEventListener('pagehide',s.savePosition);s.d.close();s.d.remove();document.body.style.overflow=s.overflow;try{s.focus?.focus()}catch{}if(notify)document.dispatchEvent(new CustomEvent('mo:aulaclose'))}
async function open(topic,meta,load){
 close(false);const d=el('dialog','mo-native-reader oro');d.setAttribute('aria-label','Leitura da aula '+topic.id);d.dataset.pvo='standard';
 const bar=el('div','oro-top mo-reader-toolbar'),back=el('button','oro-btn','← Voltar'),sizes=el('div','oro-fz'),minus=el('button','oro-btn','A−'),plus=el('button','oro-btn','A+');
 for(const b of [back,minus,plus])b.type='button';back.onclick=()=>close();minus.setAttribute('aria-label','Diminuir fonte');plus.setAttribute('aria-label','Aumentar fonte');const fontLabel=el('span','mo-reader-font');fontLabel.setAttribute('aria-label','Tamanho da fonte');sizes.append(minus,fontLabel,plus);bar.append(back,sizes);
 const wrap=el('div','mo-reader-scroll'),head=el('header','oro-card'),article=el('article','oro-leitura',meta.version?'Carregando aula…':meta.message),note=el('p','oro-note mo-reader-accounting','Leitura livre. Abrir ou fechar a aula não contabiliza revisão, XP ou avanço do ciclo.');note.id='mo-reader-accounting';d.setAttribute('aria-describedby',note.id);
 head.append(el('p','eyebrow',topic.id+' · '+topic.disciplina+(meta.version?' · V'+meta.version:'')),el('h1','oro-title oro-t2',meta.title));const progress=el('div','mo-reader-progress'),track=el('progress','mo-reader-meter'),pct=el('span','mo-reader-percent','0%');track.max=100;track.value=0;track.setAttribute('aria-label','Posição da leitura');track.setAttribute('aria-description','Posição de rolagem, sem contabilizar revisão.');pct.setAttribute('aria-hidden','true');const restart=el('button','mo-reader-restart','Início');restart.type='button';restart.setAttribute('aria-label','Voltar ao início da aula');progress.append(track,pct,restart);progress.hidden=true;wrap.append(head,article,note);d.append(bar,progress,wrap);
 const key=meta.version?'mo_aula_pos_v1:'+topic.id+':'+meta.version:null;
 let fs=17;try{fs=Math.min(26,Math.max(14,parseInt(localStorage.getItem('mo_aula_fonte'),10)||17))}catch{}
 let loaded=false,timer=null;const maxScroll=()=>Math.max(0,wrap.scrollHeight-wrap.clientHeight),ratio=()=>maxScroll()>0?Math.min(1,Math.max(0,wrap.scrollTop/maxScroll())):0;
 const savePosition=()=>{clearTimeout(timer);timer=null;if(!loaded||!key)return;try{localStorage.setItem(key,String(ratio()))}catch{}};
 const measure=()=>{if(!loaded)return;const v=maxScroll()>0?Math.round(ratio()*100):100;track.value=v;pct.textContent=v+'%';restart.disabled=wrap.scrollTop<1};
 wrap.addEventListener('scroll',()=>{if(!loaded)return;measure();clearTimeout(timer);timer=setTimeout(savePosition,180)},{passive:true});
 restart.onclick=()=>{wrap.scrollTop=0;measure();savePosition()};
 const size=()=>{const position=loaded?ratio():0;d.style.setProperty('--oro-fs',fs+'px');fontLabel.textContent=fs+' px';minus.disabled=fs<=14;plus.disabled=fs>=26;if(loaded){wrap.scrollTop=position*maxScroll();measure();savePosition()}try{localStorage.setItem('mo_aula_fonte',String(fs))}catch{}};
 minus.onclick=()=>{fs=Math.max(14,fs-2);size()};plus.onclick=()=>{fs=Math.min(26,fs+2);size()};size();
 const s={d,focus:document.activeElement,overflow:document.body.style.overflow,observer:null,savePosition,deactivate:()=>{loaded=false;clearTimeout(timer);timer=null}};active=s;window.addEventListener('pagehide',savePosition);document.body.append(d);document.body.style.overflow='hidden';d.addEventListener('cancel',e=>{e.preventDefault();close()});try{d.showModal()}catch(e){close(false);throw e}back.focus();if(typeof ResizeObserver==='function'){s.observer=new ResizeObserver(measure);s.observer.observe(wrap);s.observer.observe(article);}
 if(!meta.version)return;
 async function render(){if(active!==s)return;loaded=false;progress.hidden=true;article.setAttribute('aria-busy','true');if(window.MO_MOTION)MO_MOTION.skeleton(article,'Carregando aula…','reader');else article.textContent='Carregando aula…';try{const html=await load();if(active!==s)return;const fragment=safeBody(html);if(!fragment.textContent.trim())throw Error('Aula vazia');article.replaceChildren(fragment);progress.hidden=false;let saved=0;try{const v=Number(localStorage.getItem(key));if(Number.isFinite(v)&&v>=0&&v<=1)saved=v}catch{}wrap.scrollTop=saved*maxScroll();loaded=true;measure()}catch(e){if(active===s){const msg=el('p','oro-note','Aula indisponível. A leitura não foi contabilizada.');msg.setAttribute('role','status');const retry=el('button','oro-btn','Tentar novamente');retry.type='button';retry.onclick=render;article.replaceChildren(msg,retry)}}finally{if(active===s)article.removeAttribute('aria-busy')}}
 await render();
}
window.MO_AULA={open,close,safeBody};
})();