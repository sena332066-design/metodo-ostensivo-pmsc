/* Navegação e atalho "Abrir questões" no painel, sem alterar app.js. */
(function(){
 function nav(){const n=document.getElementById('nav');if(!n||n.querySelector('[data-oq]'))return;
  const b=document.createElement('button');b.type='button';b.setAttribute('data-oq','1');
  b.innerHTML='<span class="glyph"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 4h6l1 2h3v14H5V6h3zM9 12l2 2 4-4"/></svg></span><span>Questões Ostensivas</span>';
  b.addEventListener('click',()=>{location.href='ostensivas.html'});n.appendChild(b)}
 function atalho(){document.querySelectorAll('button[data-theory]').forEach(t=>{const n=t.nextElementSibling;if(n&&n.hasAttribute('data-oq-q'))return;
  const q=document.createElement('button');q.type='button';q.className=t.className;q.style.marginTop='8px';q.setAttribute('data-oq-q','1');q.textContent='Abrir questões';
  q.addEventListener('click',()=>{location.href='ostensivas.html?assunto='+encodeURIComponent(t.getAttribute('data-theory'))});t.after(q)})}
 function run(){nav();atalho()}
 new MutationObserver(run).observe(document.documentElement,{childList:true,subtree:true});run();
})();
