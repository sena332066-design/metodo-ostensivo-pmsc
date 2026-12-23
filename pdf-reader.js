/* Método Ostensivo — leitor integrado, PDF.js 6.5.438. */
(function(){
'use strict';
const ROOT='https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/';
let current=null, library=null;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function engine(){
 if(!library)library=import(ROOT+'legacy/build/pdf.mjs').then(p=>{
   p.GlobalWorkerOptions.workerSrc=ROOT+'legacy/build/pdf.worker.mjs';return p;
 }).catch(e=>{library=null;throw e});
 return library;
}
function isPDF(f){return /\.pdf$/i.test(f.name||'');}
function close(notify=true){
 const s=current;if(!s)return;current=null;
 s.dialog.remove();document.body.style.overflow=s.overflow;
 if(s.render)s.render.cancel();
 if(s.task)Promise.resolve(s.task.destroy()).catch(()=>{});
 if(s.focus?.isConnected)s.focus.focus();
 if(notify)document.dispatchEvent(new Event('mo:pdfclose'));
}
async function open(f,fetchBlob,download){
 close(false);
 const d=document.createElement('dialog');d.className='mo-pdf';d.setAttribute('aria-label','Leitor de PDF');
 d.innerHTML='<div class="mo-pdf-head"><strong>'+esc(f.title||f.name)+'</strong><button type="button" data-act="close" class="subtle" aria-label="Fechar leitor">Fechar ×</button></div>'+
 '<div class="mo-pdf-tools"><button data-act="prev" aria-label="Página anterior" disabled>‹</button><label>Página <input type="number" min="1" value="1" data-page disabled aria-label="Número da página"></label><span data-total>/ …</span><button data-act="next" aria-label="Próxima página" disabled>›</button><button data-act="minus" aria-label="Reduzir zoom" disabled>−</button><button data-act="fit" disabled>Ajustar</button><button data-act="plus" aria-label="Aumentar zoom" disabled>+</button><button data-act="theme" aria-pressed="false">Modo escuro</button>'+(typeof download==='function'?'<button data-act="download">Baixar</button>':'')+'</div>'+
 '<div class="mo-pdf-scroll"><p role="status" data-status>Carregando PDF privado…</p><canvas hidden aria-label="Página do documento PDF"></canvas></div>';
 const s={dialog:d,focus:document.activeElement,overflow:document.body.style.overflow,p:1,zoom:1,busy:false,doc:null,task:null,render:null};
 current=s;document.body.append(d);document.body.style.overflow='hidden';d.showModal();
 const $=q=>d.querySelector(q),canvas=$('canvas'),area=$('.mo-pdf-scroll'),status=$('[data-status]'),pageInput=$('[data-page]');
 const live=()=>current===s;
 function controls(){
   const ready=!!s.doc&&!s.busy;
   for(const k of ['prev','next','minus','fit','plus'])$('[data-act="'+k+'"]').disabled=!ready;
   pageInput.disabled=!ready;
   if(ready){$('[data-act="prev"]').disabled=s.p<=1;$('[data-act="next"]').disabled=s.p>=s.doc.numPages;
   $('[data-act="minus"]').disabled=s.zoom<=0.75;$('[data-act="plus"]').disabled=s.zoom>=3;}
 }
 async function draw(){
   if(!live()||!s.doc||s.busy)return;
   s.busy=true;controls();status.hidden=false;status.textContent='Renderizando página '+s.p+'…';canvas.hidden=true;
   try{
    const p=await s.doc.getPage(s.p);if(!live())return;
    const natural=p.getViewport({scale:1});
    const fit=Math.max(100,area.clientWidth-24)/natural.width;
    const viewport=p.getViewport({scale:fit*s.zoom});
    const pixels=viewport.width*viewport.height;
    const ratio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(7000000/pixels),8192/Math.max(viewport.width,viewport.height));
    canvas.width=Math.max(1,Math.floor(viewport.width*ratio));canvas.height=Math.max(1,Math.floor(viewport.height*ratio));
    canvas.style.width=Math.floor(viewport.width)+'px';canvas.style.height=Math.floor(viewport.height)+'px';
    s.render=p.render({canvas,viewport,transform:[ratio,0,0,ratio,0,0],background:'#ffffff'});
    await s.render.promise;if(!live())return;
    pageInput.value=String(s.p);canvas.hidden=false;status.hidden=true;area.scrollTop=0;area.scrollLeft=0;
    p.cleanup();
   }catch(e){if(live()){status.textContent='Não foi possível renderizar esta página. Você pode tentar outra página.';}}
   finally{s.render=null;s.busy=false;if(live())controls();}
 }
 d.addEventListener('cancel',e=>{e.preventDefault();close()});
 d.addEventListener('click',async e=>{
   const b=e.target.closest('[data-act]');if(!b)return;
   const a=b.dataset.act;
   if(a==='close'){close();return}
   if(a==='theme'){const dark=d.classList.toggle('pdf-dark');b.textContent=dark?'Modo claro':'Modo escuro';b.setAttribute('aria-pressed',String(dark));return}
   if(a==='download'){b.disabled=true;try{await download(f)}catch(e){if(live()){status.hidden=false;status.textContent='Falha ao baixar: '+e.message;}}finally{b.disabled=false}return}
   if(!s.doc||s.busy)return;
   if(a==='prev')s.p=Math.max(1,s.p-1);
   if(a==='next')s.p=Math.min(s.doc.numPages,s.p+1);
   if(a==='minus')s.zoom=Math.max(.75,s.zoom-.25);
   if(a==='plus')s.zoom=Math.min(3,s.zoom+.25);
   if(a==='fit')s.zoom=1;
   await draw();
 });
 pageInput.addEventListener('change',()=>{if(!s.doc||s.busy)return;s.p=Math.max(1,Math.min(s.doc.numPages,Math.trunc(Number(pageInput.value)||1)));pageInput.value=String(s.p);draw()});
 try{
   const p=await engine();if(!live())return;
   const blob=await fetchBlob(f);if(!live())return;
   const bytes=new Uint8Array(await blob.arrayBuffer());if(!live())return;
   s.task=p.getDocument({data:bytes,isEvalSupported:false,disableWorkerRendering:true,enableXfa:false,cMapUrl:ROOT+'cmaps/',cMapPacked:true,standardFontDataUrl:ROOT+'standard_fonts/',wasmUrl:ROOT+'wasm/',iccUrl:ROOT+'iccs/'});
   s.doc=await s.task.promise;if(!live())return;
   pageInput.max=String(s.doc.numPages);$('[data-total]').textContent='/ '+s.doc.numPages;
   await draw();
 }catch(e){if(live()){status.hidden=false;status.textContent='Não foi possível abrir o PDF. Confira a conexão e tente novamente. '+(e.message||'');controls();}}
}
window.MO_PDF={isPDF,open,close};
})();
