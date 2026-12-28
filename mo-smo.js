/* SMO — visual only. No network, accounting, artificial delay or new dependencies. */
(function(){
'use strict';
if(window.MO_MOTION)return;
const d=document,root=d.documentElement,key='mo_motion_profile_v1',profiles=['immersive','balanced','minimal','off'],mq=matchMedia('(prefers-reduced-motion: reduce)');
let selected='immersive';try{const v=localStorage.getItem(key);if(profiles.includes(v))selected=v}catch{}
const active=new Map(),seen=new WeakSet(),revealed=new WeakSet();let pending=0,lastHeading='',signalNode=null;
function effective(){return mq.matches?'off':selected}
function cancel(){for(const a of active.values())a.cancel();active.clear();d.querySelectorAll('.smo-wave,.smo-signal').forEach(e=>e.remove());signalNode=null}
function apply(){const v=effective();root.dataset.smo=v;if(v==='off'||d.hidden)cancel();window.dispatchEvent(new CustomEvent('mo:motion',{detail:{selected,effective:v}}))}
function set(v){if(!profiles.includes(v))return false;selected=v;cancel();let saved=true;try{localStorage.setItem(key,v)}catch{saved=false}apply();return saved}
function run(e,frames,options){if(!e||!e.isConnected||d.hidden||effective()==='off'||typeof e.animate!=='function')return;active.get(e)?.cancel();const a=e.animate(frames,{fill:'none',easing:'cubic-bezier(.22,.8,.24,1)',...options});active.set(e,a);const done=()=>{if(active.get(e)===a)active.delete(e)};a.onfinish=done;a.oncancel=done;return a}
function entrance(e,i=0){if(!e||seen.has(e))return;seen.add(e);const v=effective();if(v==='off'||v==='minimal')return;const k=v==='immersive'?1:.6;run(e,[{opacity:.68,translate:'0 '+Math.round(15*k)+'px'},{opacity:1,translate:'0 0'}],{duration:440*k,delay:Math.min(i,4)*45*k,fill:'backwards'})}
function wave(e){if(effective()!=='immersive'||d.hidden||!e||!e.isConnected)return;const n=d.createElement('i');n.className='smo-wave';n.setAttribute('aria-hidden','true');e.append(n);const a=run(n,[{opacity:.45,transform:'scale(.2)'},{opacity:0,transform:'scale(1.1)'}],{duration:420});if(a){a.onfinish=()=>{active.delete(n);n.remove()};a.oncancel=()=>{active.delete(n);n.remove()}}else n.remove()}
function signal(){const v=effective(),host=d.querySelector('.app-toolbar');if(!host||d.hidden||!['immersive','balanced'].includes(v))return;if(signalNode){active.get(signalNode)?.cancel();signalNode.remove()}const n=d.createElement('i');signalNode=n;n.className='smo-signal';n.setAttribute('aria-hidden','true');host.append(n);const a=run(n,[{opacity:.95,transform:'translateX(-105%)'},{opacity:1,offset:.55},{opacity:0,transform:'translateX(240%)'}],{duration:v==='immersive'?920:480});const done=()=>{active.delete(n);n.remove();if(signalNode===n)signalNode=null};if(a){a.onfinish=done;a.oncancel=done}else done()}
const io='IntersectionObserver'in window?new IntersectionObserver(es=>{for(const x of es)if(x.isIntersecting){io.unobserve(x.target);if(!revealed.has(x.target)){revealed.add(x.target);entrance(x.target)}}},{threshold:.08}):null;
function scan(){pending=0;if(d.hidden)return;const rootPanel=d.querySelector('#screen:not(:has(iframe)),#gp,#nc-content');if(!rootPanel)return;const candidates=[...rootPanel.querySelectorAll('#screen>.card,.holo-intro,.holo-metrics .metric,.holo-analysis-item,.holo-mission,#gp .gm-card,#gp .gp-stat,#gp .gp-rk,#nc-content>.nc-panel,#nc-content .card,#nc-content .nc-stat')].filter(e=>!e.closest('.mo-native-reader,.oro-leitura,#oq,.mco-solar')&&e.isConnected);let i=0;for(const e of candidates.slice(0,24)){if(seen.has(e))continue;const r=e.getBoundingClientRect();if(r.bottom>0&&r.top<innerHeight){entrance(e,i++);}else if(io&&!revealed.has(e)){io.observe(e)}else entrance(e)}}
function queue(){if(!pending&&!d.hidden)pending=requestAnimationFrame(scan)}
function skeleton(e,text,kind='panel'){if(!e)return;const wrap=d.createElement('div');wrap.className='smo-loading';wrap.dataset.kind=kind;wrap.setAttribute('role','status');const label=d.createElement('p');label.className='muted';label.textContent=text;wrap.append(label);const body=d.createElement('div');body.className='smo-skeleton';body.setAttribute('aria-hidden','true');for(let i=0;i<(kind==='reader'?5:3);i++){const row=d.createElement('i');row.className='smo-placeholder';body.append(row)}wrap.append(body);e.replaceChildren(wrap)}
function ready(){
 const area=d.querySelector('#screen,#gp,#mp');if(area){new MutationObserver(queue).observe(area,{childList:true,subtree:true});queue()}
 const heading=d.getElementById('heading');if(heading){lastHeading=heading.textContent;new MutationObserver(()=>{const title=heading.textContent;if(title!==lastHeading){lastHeading=title;signal();queue()}}).observe(heading,{childList:true,characterData:true,subtree:true})}
 d.addEventListener('pointerdown',e=>{const b=e.target.closest?.('#nav button,#settingsOpen,#settingsClose');if(b&&!b.disabled){wave(b);if(b.closest('#nav'))signal()}},true);
 d.addEventListener('click',e=>{const b=e.target.closest?.('#nav button,#settingsOpen,#settingsClose');if(e.detail===0&&b&&!b.disabled){wave(b);if(b.closest('#nav'))signal()}},true);
 d.addEventListener('visibilitychange',()=>{if(d.hidden){cancel();if(pending)cancelAnimationFrame(pending);pending=0}else queue()});
 window.addEventListener('storage',e=>{if(e.key===key){selected=profiles.includes(e.newValue)?e.newValue:'immersive';cancel();apply()}});
 const listener=()=>{cancel();apply()};if(mq.addEventListener)mq.addEventListener('change',listener);else mq.addListener(listener);
 window.addEventListener('pagehide',()=>{cancel();io?.disconnect()});
}
window.MO_MOTION={get:()=>selected,effective,set,entrance,skeleton,run,signal};
apply();if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();
