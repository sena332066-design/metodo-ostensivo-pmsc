/* Painel: relê o ciclo ao voltar para a aba, para refletir blocos homologados em Questões Ostensivas. */
(function(){
 var away=0;
 function recarregar(){
  if(typeof read!=='function'||typeof render!=='function')return;
  if(typeof user==='undefined'||!user||typeof view==='undefined'||view!=='home')return;
  if(typeof busy!=='undefined'&&busy)return;
  var app=document.getElementById('app');if(!app||app.hidden)return;
  if(document.querySelector('dialog[open]')||!navigator.onLine)return;
  read().then(function(ok){if(ok)render()}).catch(function(){})}
 document.addEventListener('visibilitychange',function(){
  if(document.hidden){away=Date.now();return}
  if(away&&Date.now()-away>10000)recarregar()});
 window.addEventListener('pageshow',function(e){if(e.persisted)recarregar()});
})();
