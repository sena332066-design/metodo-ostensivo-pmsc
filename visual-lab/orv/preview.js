'use strict';
// Isolated preview. No storage, auth, fetch, timers or new preference engine.
const root=document.documentElement,scene=document.getElementById('scene'),profile=document.getElementById('profile'),mq=matchMedia('(prefers-reduced-motion: reduce)'),status=document.getElementById('status');
function effective(){return document.hidden||mq.matches?'off':profile.value}
function settle(){scene.classList.remove('orv-playing');root.dataset.smo=effective()}
function play(){settle();if(['immersive','balanced'].includes(effective())){void scene.offsetWidth;scene.classList.add('orv-playing');status.textContent='Prévia: '+(effective()==='immersive'?'Imersivo':'Equilibrado')+'.'}else status.textContent='Prévia estática: movimento desativado ou reduzido.'}
function composition(plain){settle();scene.classList.toggle('is-plain',plain);document.getElementById('plain').setAttribute('aria-pressed',String(plain));document.getElementById('cinema').setAttribute('aria-pressed',String(!plain));play()}
document.getElementById('plain').onclick=()=>composition(true);document.getElementById('cinema').onclick=()=>composition(false);
document.getElementById('replay').onclick=play;document.getElementById('settle').onclick=()=>{settle();status.textContent='Composição estática.'};profile.onchange=play;mq.addEventListener('change',settle);document.addEventListener('visibilitychange',settle);window.addEventListener('pagehide',settle);
play();
