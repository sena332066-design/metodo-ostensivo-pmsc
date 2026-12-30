/* Retorno ao painel: leitura oficial, com proteção de versão e formulários em edição. */
(function(){
'use strict';
let pending=false,again=false;
function context(){if(typeof user==='undefined'||!user||!navigator.onLine||busy||document.hidden||document.getElementById('app')?.hidden||document.querySelector('#screen .mo-embed')||document.querySelector('dialog[open]'))return null;if(view==='home')return 'home';if(['rev','quiz'].includes(view)&&!edit)return view;return null}
function formStamp(){const f=document.getElementById('entry');return f?JSON.stringify(Array.from(f.querySelectorAll('input,select')).map(x=>[x.id,x.value])):''}
async function refresh(){
 const mode=context();if(!mode)return;if(pending){again=true;return}pending=true;const owner=user.id,old=version,stamp=formStamp(),prior=storageOk?mcoState(records):null;
 try{
  const state=requireOK(await client.from('mo_state').select('records,version').eq('user_id',owner).single()),nextLegacy=await readLegacy(owner);
  if(context()!==mode||user.id!==owner||version!==old||state.version<version||(mode!=='home'&&formStamp()!==stamp))return;
  const legacyChanged=JSON.stringify([...legacyKeys])!==JSON.stringify([...nextLegacy]);legacyKeys=nextLegacy;const actual=mcoState(state.records);
  if(state.version!==version||!storageOk||legacyChanged){if(prior)window.MO_NEURAL?.seed(owner,prior,old);window.MO_NEURAL?.seed(owner,actual,state.version);records=state.records;version=state.version;storageOk=true;if(mode!=='home'&&chosen===prior?.current.id)chosen=actual.current.id;render();saveRoute()}
 }catch(e){if(context()===mode&&user.id===owner&&version===old){if(mode==='home'){storageOk=false;render()}notify('Não foi possível sincronizar o ciclo. Recarregue para conferir a etapa.')}}
 finally{pending=false;if(again){again=false;queueMicrotask(refresh)}}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&view==='home')refresh()});
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
window.addEventListener('popstate',()=>queueMicrotask(refresh));
document.addEventListener('mo:home-entry',()=>queueMicrotask(refresh));
document.addEventListener('mo:native-entry',()=>queueMicrotask(refresh));
window.addEventListener('mo:oq-homologated',()=>{if(context()==='home')refresh()});
})();
