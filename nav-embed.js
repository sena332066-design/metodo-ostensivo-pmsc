/* Abas do menu que eram páginas separadas passam a abrir abaixo do menu, sem recarregar. */
(function(){
'use strict';
if(window.__moEmb||window.self!==window.top)return;window.__moEmb=1;
const d=document;
const PAGES={'data-oq':['ostensivas.html?v=svo-metricas','Resolver Questões'],'data-gp':['gamificacao.html?v=svo-metricas','Graduações'],'data-me':['mapa.html?v=svo-metricas','Núcleo Cognitivo'],'data-nx':['nexus.html?v=svo-metricas','Nexus Normas'],'data-oro':['oro.html?v=svo-metricas','Redação Ostensiva']};
const OWN='[data-oq],[data-gp],[data-me],[data-nx],[data-oro]';
const INNER='.gp-back,.mp-back,.oq-head a[href="index.html"]{display:none!important}html,body{background:transparent!important;min-height:0!important;height:auto!important}.oq-shell{padding-top:4px!important}html::after{display:none!important}body>.oq-shell,body>#mp,body>#oq{animation:none!important}';
let cur=null,fr=null,ro=null,mo=null;
const $=i=>d.getElementById(i);
const st=d.createElement('style');st.textContent='.mo-embed{display:block;width:100%;height:70vh;border:0;background:transparent}';d.head.appendChild(st);
function mark(){const n=$('nav');if(!n||!cur)return;n.querySelectorAll('button').forEach(b=>{if(b.hasAttribute(cur))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')})}
function clear(){const n=$('nav');if(!n)return;n.querySelectorAll(OWN).forEach(b=>b.removeAttribute('aria-current'))}
function leave(){cur=null;fr=null;if(ro)ro.disconnect();if(mo)mo.disconnect();clear()}
function home(){const n=$('nav');const b=n&&n.querySelector('button:not([data-oq]):not([data-gp]):not([data-me]):not([data-nx]):not([data-oro])');if(b)b.click()}
function fit(){try{const doc=fr&&fr.contentDocument;if(!doc||!doc.documentElement)return;const h=Math.ceil(doc.documentElement.offsetHeight);if(h>50)fr.style.height=(h+2)+'px'}catch(e){}}
function onload(){
 let doc,w;
 try{doc=fr.contentDocument;w=fr.contentWindow;const p=doc.location.pathname;if(!/(ostensivas|gamificacao|mapa|nexus|oro)\.html$/.test(p)){home();return}}catch(e){return}
 try{const s=doc.createElement('style');s.textContent=INNER;doc.head.appendChild(s)}catch(e){}
 try{const l=doc.createElement('link');l.rel='stylesheet';l.href='calmo-embed.css?v=1';doc.head.appendChild(l);const smo=doc.createElement('link');smo.rel='stylesheet';smo.href='mo-smo.css?v=immersive-visible';doc.head.appendChild(smo)}catch(e){}
 try{w.history.back=home}catch(e){}
 try{doc.addEventListener('click',function(e){const a=e.target.closest&&e.target.closest('a[href]');if(!a)return;const h=a.getAttribute('href')||'';try{const u=new URL(h,doc.location.href),id=u.searchParams.get('aula');if(u.origin===location.origin&&/\/index\.html$/.test(u.pathname)&&/^#[0-9]{3}$/.test(id||'')&&window.MO_OPEN_AULA){e.preventDefault();e.stopImmediatePropagation();window.MO_OPEN_AULA(id);return}}catch{}if(/^(\.\/)?index\.html(\?.*)?$/.test(h)||h==='./'||h==='/'){e.preventDefault();e.stopImmediatePropagation();home()}},true)}catch(e){}
 if(ro)ro.disconnect();if(mo)mo.disconnect();
 try{ro=new ResizeObserver(fit);ro.observe(doc.documentElement);mo=new MutationObserver(fit);mo.observe(doc.body,{childList:true,subtree:true,attributes:true})}catch(e){}
 fit();setTimeout(fit,300);setTimeout(fit,1200);
}
function open(attr,url){
 const P=PAGES[attr],s=$('screen'),h=$('heading');if(!P||!s)return;
 if(cur===attr&&fr&&fr.isConnected&&!url)return;
 cur=attr;
 fr=d.createElement('iframe');fr.className='mo-embed';fr.title=P[1];fr.src=url||P[0];
 fr.addEventListener('load',onload);
 s.replaceChildren(fr);
 if(h)h.textContent=P[1];
 mark();
 try{window.scrollTo({top:0,behavior:(window.matchMedia('(prefers-reduced-motion: reduce)').matches||['off','minimal'].includes(window.MO_MOTION?.effective()))?'auto':'smooth'})}catch(e){window.scrollTo(0,0)}
}
d.addEventListener('click',function(e){
 const t=e.target;if(!t||!t.closest)return;
 const b=t.closest('#nav button');
 if(b){for(const a in PAGES){if(b.hasAttribute(a)){e.preventDefault();e.stopImmediatePropagation();open(a);return}}}
 if(b&&cur&&fr&&fr.isConnected){
  // A navegação nativa reconhece o iframe; não simular cliques em abas intermediárias.
  leave();
  return;
 }
 const oro=t.closest('.ta-oro');
 if(oro){e.preventDefault();e.stopImmediatePropagation();open('data-oro');return}
 const q=t.closest('button[data-oq-q]');
 if(q){const p=q.previousElementSibling,id=p&&p.getAttribute('data-theory');e.preventDefault();e.stopImmediatePropagation();open('data-oq',id?'ostensivas.html?v=svo-metricas&assunto='+encodeURIComponent(id):undefined);return}
 const av=t.closest('#oq-aviso button');
 if(av){e.preventDefault();e.stopImmediatePropagation();open('data-oq')}
},true);
function warm(){
 if(window.__moWarm)return;window.__moWarm=1;
 Object.keys(PAGES).forEach(function(a){
  fetch(PAGES[a][0]).then(function(r){return r.ok?r.text():''}).then(function(t){
   const re=/(?:src|href)=["']([^"':]+\.(?:js|css)[^"']*)["']/g;let m;
   while((m=re.exec(t))){const l=d.createElement('link');l.rel='prefetch';l.href=m[1];d.head.appendChild(l)}
  }).catch(function(){});
 });
}
function watch(){
 const s=$('screen'),n=$('nav');
 if(s)new MutationObserver(function(){if(cur&&!(fr&&fr.isConnected)){leave()}}).observe(s,{childList:true});
 if(n)new MutationObserver(function(){if(cur&&fr&&fr.isConnected)mark()}).observe(n,{childList:true});
 if('requestIdleCallback' in window)requestIdleCallback(warm,{timeout:4000});else setTimeout(warm,2500);
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',watch);else watch();
})();
