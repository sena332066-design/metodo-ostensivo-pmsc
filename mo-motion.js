/* Animações sempre ligadas: remove regras de "reduzir movimento" e libera as de "no-preference". */
(function(){
'use strict';
if(window.__moMotion)return;window.__moMotion=1;
const RED=/prefers-reduced-motion\s*:\s*reduce/,NOP=/prefers-reduced-motion\s*:\s*no-preference/;
function fix(){
 for(const sh of Array.from(document.styleSheets)){
  let rules;try{rules=sh.cssRules}catch(e){continue}
  for(let i=rules.length-1;i>=0;i--){
   const r=rules[i];
   if(r.type!==4||!r.media)continue;
   const t=r.media.mediaText||'';
   try{
    if(RED.test(t)){sh.deleteRule(i)}
    else if(NOP.test(t)){
     const inner=Array.from(r.cssRules).map(x=>x.cssText);
     sh.deleteRule(i);
     inner.forEach((c,k)=>sh.insertRule(c,i+k));
    }
   }catch(e){}
  }
 }
}
fix();
document.addEventListener('DOMContentLoaded',fix);
window.addEventListener('load',fix);
})();
