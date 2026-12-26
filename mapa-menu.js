/* Item "Núcleo Cognitivo" no menu do Painel Geral, sem alterar app.js. */
(function(){
 function nav(){const n=document.getElementById('nav');if(!n||n.querySelector('[data-me]'))return;
  const b=document.createElement('button');b.type='button';b.setAttribute('data-me','1');
  b.innerHTML='<span class="glyph"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 4v16M12 5C7 1 4 6 5 9c-4 2-3 7 0 8 0 4 5 5 7 1M12 5c5-4 8 1 7 4 4 2 3 7 0 8 0 4-5 5-7 1M6 10l3 2-2 4M18 10l-3 2 2 4"/></svg></span><span>Núcleo Cognitivo</span>';
  b.addEventListener('click',()=>{location.href='mapa.html'});
  const g=n.querySelector('[data-gp]');if(g&&g.nextSibling)n.insertBefore(b,g.nextSibling);else n.appendChild(b)}
 new MutationObserver(nav).observe(document.documentElement,{childList:true,subtree:true});nav();
})();
