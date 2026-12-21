/* Botão "Abrir painel de graduações" no cartão da gamificação em Questões Ostensivas. */
(function(){
const root=document.getElementById('oq');if(!root)return;
function add(){
 const c=document.getElementById('gm-home');
 if(!c||c.querySelector('[data-gp]')||!c.querySelector('.gm-top'))return;
 const a=document.createElement('a');a.href='gamificacao.html';a.setAttribute('data-gp','1');a.textContent='Abrir painel de graduações →';
 a.style.cssText='display:block;margin-top:14px;padding:10px;text-align:center;border:1px solid #3a7ea0;border-radius:4px 12px 4px 12px;color:#8cffe6;background:#022b2766;text-decoration:none;font-size:13px;letter-spacing:.06em;text-transform:uppercase';
 c.appendChild(a)}
new MutationObserver(add).observe(root,{childList:true,subtree:true});add();
})();
