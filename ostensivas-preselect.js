/* Pré-seleciona o assunto vindo de ?assunto=ID no formulário de novo bloco. */
(function(){
 const p=new URLSearchParams(location.search).get('assunto');if(!p)return;
 let done=false;
 const t=()=>{if(done)return;const s=document.getElementById('ss');if(!s)return;done=true;obs.disconnect();
  if([...s.options].some(o=>o.value===p)){s.value=p;s.dispatchEvent(new Event('change'))}};
 const obs=new MutationObserver(t);obs.observe(document.documentElement,{childList:true,subtree:true});t();
})();
