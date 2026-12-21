/* Item "Mapa de Erros" no menu do Painel Geral, sem alterar app.js. */
(function(){
 function nav(){const n=document.getElementById('nav');if(!n||n.querySelector('[data-me]'))return;
  const b=document.createElement('button');b.type='button';b.setAttribute('data-me','1');
  b.innerHTML='<span class="glyph"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3l7.5 4.3v9.4L12 21l-7.5-4.3V7.3zM12 8v4l3 2"/></svg></span><span>Mapa de Erros</span>';
  b.addEventListener('click',()=>{location.href='mapa.html'});
  const g=n.querySelector('[data-gp]');if(g&&g.nextSibling)n.insertBefore(b,g.nextSibling);else n.appendChild(b)}
 new MutationObserver(nav).observe(document.documentElement,{childList:true,subtree:true});nav();
})();
