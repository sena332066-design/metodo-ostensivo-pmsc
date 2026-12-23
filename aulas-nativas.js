/* Leitor de Aulas Ostensivas: mesmas classes editoriais e escala tipográfica ORO. */
(function(){
'use strict';
let active=null;
const allowed=new Set(['P','H2','H3','H4','STRONG','B','EM','I','DIV','SECTION','UL','OL','LI','BLOCKQUOTE','A','BR','TABLE','THEAD','TBODY','TR','TH','TD']);
const origins=new Set(['https://planalto.gov.br','https://www.planalto.gov.br','https://www2.camara.leg.br','https://normas.leg.br']);
function safeBody(html){
 const src=new DOMParser().parseFromString(String(html),'text/html'),f=document.createDocumentFragment();
 function copy(n,to){
  if(n.nodeType===3){to.append(document.createTextNode(n.textContent));return}
  if(n.nodeType!==1||!allowed.has(n.tagName))return;
  const x=document.createElement(n.tagName.toLowerCase());
  const classes=String(n.className||'').split(/\s+/).filter(c=>['oro-reading-card','oro-reading-summary','oro-note'].includes(c));if(classes.length)x.className=classes.join(' ');
  if(n.tagName==='A'){try{const u=new URL(n.getAttribute('href'));if(origins.has(u.origin)){x.href=u.href;x.target='_blank';x.rel='noopener noreferrer'}}catch{}}
  Array.from(n.childNodes).forEach(k=>copy(k,x));to.append(x);
 }
 Array.from(src.body.childNodes).forEach(n=>copy(n,f));return f;
}
const el=(t,c,v)=>{const n=document.createElement(t);if(c)n.className=c;if(v!==undefined)n.textContent=v;return n};
function close(notify=true){const s=active;if(!s)return;active=null;s.d.close();s.d.remove();document.body.style.overflow=s.overflow;try{s.focus?.focus()}catch{}if(notify)document.dispatchEvent(new CustomEvent('mo:aulaclose'))}
async function open(topic,meta,load){
 close(false);const d=el('dialog','mo-native-reader oro');d.setAttribute('aria-label','Leitura da aula '+topic.id);
 const bar=el('div','oro-top mo-reader-toolbar'),back=el('button','oro-btn','← Voltar'),sizes=el('div','oro-fz'),minus=el('button','oro-btn','A−'),plus=el('button','oro-btn','A+');
 for(const b of [back,minus,plus])b.type='button';back.onclick=()=>close();minus.setAttribute('aria-label','Diminuir fonte');plus.setAttribute('aria-label','Aumentar fonte');sizes.append(minus,plus);bar.append(back,sizes);
 const wrap=el('div','mo-reader-scroll'),head=el('header','oro-card'),article=el('article','oro-leitura',meta.version?'Carregando aula…':meta.message),note=el('p','oro-note','Leitura livre. Abrir ou fechar a aula não contabiliza revisão, XP ou avanço do ciclo.');
 head.append(el('p','eyebrow',topic.id+' · '+topic.disciplina+(meta.version?' · V'+meta.version:'')),el('h1','oro-title oro-t2',meta.title));wrap.append(head,article,note);d.append(bar,wrap);
 let fs=17;try{fs=Math.min(26,Math.max(14,parseInt(localStorage.getItem('mo_aula_fonte'),10)||17))}catch{}const size=()=>{d.style.setProperty('--oro-fs',fs+'px');try{localStorage.setItem('mo_aula_fonte',String(fs))}catch{}};minus.onclick=()=>{fs=Math.max(14,fs-2);size()};plus.onclick=()=>{fs=Math.min(26,fs+2);size()};size();
 const s={d,focus:document.activeElement,overflow:document.body.style.overflow};active=s;document.body.append(d);document.body.style.overflow='hidden';d.addEventListener('cancel',e=>{e.preventDefault();close()});d.showModal();
 if(!meta.version)return;
 try{const html=await load();if(active!==s)return;const fragment=safeBody(html);if(!fragment.childNodes.length)throw Error('Aula vazia');article.replaceChildren(fragment)}
 catch(e){if(active===s)article.textContent='Aula indisponível. Volte e tente novamente.'}
}
window.MO_AULA={open,close,safeBody};
})();