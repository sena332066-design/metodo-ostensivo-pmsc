/* Sincronização somente leitura do ciclo no retorno ao Início, inclusive de iframes. */
(function(){
'use strict';
let pending=false,again=false;
function home(){return typeof user!=='undefined'&&user&&typeof view!=='undefined'&&view==='home'&&!document.querySelector('#screen .mo-embed')&&!document.querySelector('dialog[open]')&&!document.getElementById('app')?.hidden&&!document.hidden}
async function refresh(){
 if(!home()||!navigator.onLine||busy)return;
 if(pending){again=true;return}
 pending=true;const owner=user.id,old=version;
 try{
  const state=requireOK(await client.from('mo_state').select('records,version').eq('user_id',owner).single());
  mcoState(state.records);
  if(!home()||user.id!==owner||busy||version!==old||state.version<version)return;
  if(state.version!==version||!storageOk){records=state.records;version=state.version;storageOk=true;render()}
 }catch(e){if(home()&&user.id===owner&&!busy&&version===old){storageOk=false;render();notify('Não foi possível sincronizar o ciclo. Recarregue para conferir a etapa.')}}
 finally{pending=false;if(again){again=false;queueMicrotask(refresh)}}
}
document.addEventListener('click',e=>{if(e.target.closest?.('[data-go="home"]'))setTimeout(refresh,0)},true);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
window.addEventListener('popstate',()=>queueMicrotask(refresh));
document.addEventListener('mo:home-entry',()=>queueMicrotask(refresh));
})();
