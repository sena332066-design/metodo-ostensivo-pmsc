/* Item "Redação" (ORO) no menu principal, sem alterar app.js. */
(function(){
function nav(){const n=document.getElementById('nav');if(!n||n.querySelector('[data-oro]'))return;
 const b=document.createElement('button');b.type='button';b.setAttribute('data-oro','1');
 b.innerHTML='<span class="glyph"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/></svg></span><span>Redação</span>';
 b.addEventListener('click',()=>{location.href='oro.html'});
 n.appendChild(b)}
new MutationObserver(nav).observe(document.documentElement,{childList:true,subtree:true});nav();
})();
