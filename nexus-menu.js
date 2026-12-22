/* Item "Nexus Normas" no menu do Painel Geral, sem alterar app.js. */
(function(){
 function nav(){const n=document.getElementById('nav');if(!n||n.querySelector('[data-nx]'))return;
  const b=document.createElement('button');b.type='button';b.setAttribute('data-nx','1');
  b.innerHTML='<span class="glyph"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 8h10v8H7zM9.5 11.5h2M12.5 11.5h2M12 4.5V8M5 11v3M19 11v3"/></svg></span><span>Nexus Normas</span>';
  b.addEventListener('click',()=>{location.href='nexus.html?v=command-time'});
  const m=n.querySelector('[data-me]');if(m&&m.nextSibling)n.insertBefore(b,m.nextSibling);else n.appendChild(b)}
 new MutationObserver(nav).observe(document.documentElement,{childList:true,subtree:true});nav();
})();
