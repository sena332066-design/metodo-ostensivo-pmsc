/* SMO — visual only. No network, accounting, artificial delay or new dependencies. */
(function(){
'use strict';
if(window.MO_MOTION)return;
const d=document,root=d.documentElement,key='mo_motion_profile_v1',profiles=['immersive','balanced','minimal','off'],mq=matchMedia('(prefers-reduced-motion: reduce)');
let selected='immersive';try{const v=localStorage.getItem(key);if(profiles.includes(v))selected=v}catch{}
const active=new Map(),seen=new WeakSet(),revealed=new WeakSet();let pending=0,rail=null,railPulse=null,route='';
function effective(){return mq.matches?'off':selected}
function cancel(){for(const a of active.values())a.cancel();active.clear();d.querySelectorAll('.smo-wave').forEach(e=>e.remove());railPulse?.cancel();railPulse=null}
function apply(){const v=effective();root.dataset.smo=v;root.toggleAttribute('data-svo-hidden',d.hidden);if(v==='off'||d.hidden)cancel();window.dispatchEvent(new CustomEvent('mo:motion',{detail:{selected,effective:v}}))}
function set(v){if(!profiles.includes(v))return false;selected=v;cancel();let saved=true;try{localStorage.setItem(key,v)}catch{saved=false}apply();if(v==='immersive')signal();return saved}
function run(e,frames,options){if(!e||!e.isConnected||d.hidden||effective()==='off'||typeof e.animate!=='function')return;active.get(e)?.cancel();const a=e.animate(frames,{fill:'none',easing:'cubic-bezier(.22,.8,.24,1)',...options});active.set(e,a);const done=()=>{if(active.get(e)===a)active.delete(e)};a.onfinish=done;a.oncancel=done;return a}
function entrance(e,i=0){if(!e||seen.has(e))return;seen.add(e);const v=effective();if(v==='off'||v==='minimal')return;const k=v==='immersive'?1:.55;run(e,[{opacity:.56,translate:'0 '+Math.round(16*k)+'px'},{opacity:1,translate:'0 0'}],{duration:440*k,delay:Math.min(i,4)*55*k,fill:'backwards'})}
function wave(e){if(effective()!=='immersive'||d.hidden||!e||!e.isConnected)return;const n=d.createElement('i');n.className='smo-wave';n.setAttribute('aria-hidden','true');e.append(n);const a=run(n,[{opacity:.45,transform:'scale(.2)'},{opacity:0,transform:'scale(1.1)'}],{duration:420});if(a){a.onfinish=()=>{active.delete(n);n.remove()};a.oncancel=()=>{active.delete(n);n.remove()}}else n.remove()}
function signal(){
 if(effective()!=='immersive'||d.hidden)return;
 const toolbar=d.querySelector('.app-toolbar');if(!toolbar)return;
 if(!rail||!rail.isConnected){rail=d.createElement('span');rail.className='smo-command-rail';rail.setAttribute('aria-hidden','true');const beam=d.createElement('i');rail.append(beam);toolbar.append(rail)}
 railPulse?.cancel();const beam=rail.firstElementChild;
 if(typeof beam.animate==='function'){railPulse=beam.animate([{transform:'translateX(-105%)',opacity:.2},{opacity:1,offset:.18},{transform:'translateX(420%)',opacity:0}],{duration:760,easing:'cubic-bezier(.2,.7,.2,1)'});railPulse.onfinish=()=>{railPulse=null}}
}
function orbital(){
 const svg=d.querySelector('.mco-solar');if(!svg||svg.querySelector('.smo-orbit-signal'))return;
 const core=svg.querySelector('g[transform="translate(255 255)"]');if(!core)return;
 const ns='http://www.w3.org/2000/svg',g=d.createElementNS(ns,'g');g.setAttribute('class','smo-orbit-signal');g.setAttribute('aria-hidden','true');
 for(const [r,color,dash] of [[101,'#6CB9B9','12 88'],[112,'#FFB74D','7 93']]){const c=d.createElementNS(ns,'circle');c.setAttribute('r',String(r));c.setAttribute('fill','none');c.setAttribute('stroke',color);c.setAttribute('stroke-width','1.65');c.setAttribute('pathLength','100');c.setAttribute('stroke-dasharray',dash);g.append(c)}
 core.insertBefore(g,core.children[1]||null);
}
const io='IntersectionObserver'in window?new IntersectionObserver(es=>{for(const x of es)if(x.isIntersecting){io.unobserve(x.target);if(!revealed.has(x.target)){revealed.add(x.target);entrance(x.target)}}},{threshold:.08}):null;
function scan(){pending=0;if(d.hidden)return;const head=d.querySelector('#heading');if(head&&head.textContent!==route){route=head.textContent;signal()}orbital();const rootPanel=d.querySelector('#screen:not(:has(iframe)),#gp,#mp,#oro,#nx');if(!rootPanel)return;const candidates=[...rootPanel.querySelectorAll('#screen>.card,#screen>.section:not(:has(.card)),.holo-intro,.holo-metrics .card,.holo-analysis-item,.holo-mission,#gp>.gm-card,#gp .gp-med,#nc-content>.nc-panel,#mp .nc-intro,#oro .oro-card:not(:has(.oro-leitura)),#nx>.nx-panel')].filter(e=>!e.closest('.mo-native-reader,.oro-leitura,#oq,.mco-solar')&&e.isConnected);let i=0;for(const e of candidates.slice(0,24)){if(seen.has(e))continue;const r=e.getBoundingClientRect();if(r.bottom>0&&r.top<innerHeight){entrance(e,i++);}else if(io&&!revealed.has(e)){io.observe(e)}else entrance(e)}}
function queue(){if(!pending&&!d.hidden)pending=requestAnimationFrame(scan)}
function skeleton(e,text,kind='panel'){if(!e)return;const wrap=d.createElement('div');wrap.className='smo-loading';wrap.dataset.kind=kind;wrap.setAttribute('role','status');const label=d.createElement('p');label.className='muted';label.textContent=text;wrap.append(label);const body=d.createElement('div');body.className='smo-skeleton';body.setAttribute('aria-hidden','true');for(let i=0;i<(kind==='reader'?5:3);i++){const row=d.createElement('i');row.className='smo-placeholder';body.append(row)}wrap.append(body);e.replaceChildren(wrap)}
function ready(){
 const robot=d.getElementById('nxAndroid');if(robot&&'IntersectionObserver'in window){const observer=new IntersectionObserver(es=>{for(const e of es)robot.classList.toggle('svo-outside',!e.isIntersecting)},{threshold:.05});observer.observe(robot);window.addEventListener('pagehide',()=>observer.disconnect(),{once:true})}
 const area=d.querySelector('#screen,#gp,#mp,#oro,#nx');if(area){new MutationObserver(queue).observe(area,{childList:true,subtree:true});queue()}
 d.addEventListener('click',e=>{const b=e.target.closest?.('#nav button,#settingsOpen,#settingsClose');if(b&&!b.disabled){wave(b);if(b.closest('#nav')||b.id==='settingsOpen')signal()}},true);
 d.addEventListener('visibilitychange',()=>{root.toggleAttribute('data-svo-hidden',d.hidden);if(d.hidden){cancel();if(pending)cancelAnimationFrame(pending);pending=0}else queue()});
 window.addEventListener('storage',e=>{if(e.key===key){selected=profiles.includes(e.newValue)?e.newValue:'immersive';cancel();apply()}});
 const listener=()=>{cancel();apply();if(effective()==='immersive')signal()};if(mq.addEventListener)mq.addEventListener('change',listener);else mq.addListener(listener);
 window.addEventListener('pagehide',()=>{cancel();io?.disconnect()});
}
window.MO_MOTION={get:()=>selected,effective,set,entrance,skeleton,run};
apply();if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();
