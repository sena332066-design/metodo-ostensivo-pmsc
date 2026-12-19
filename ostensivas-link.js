/* Insere "Questões Ostensivas" na navegação sem alterar app.js. */
(function(){
 function add(){const nav=document.getElementById('nav');if(!nav||nav.querySelector('[data-oq]'))return;
  const b=document.createElement('button');b.type='button';b.setAttribute('data-oq','1');
  b.innerHTML='<span class="glyph"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 4h6l1 2h3v14H5V6h3zM9 12l2 2 4-4"/></svg></span><span>Questões Ostensivas</span>';
  b.addEventListener('click',()=>{location.href='ostensivas.html'});nav.appendChild(b)}
 new MutationObserver(add).observe(document.documentElement,{childList:true,subtree:true});add();
})();
