/* Transferência Neural — apresentação somente. Nenhum lançamento, XP ou avanço. */
(function(root){
'use strict';
const palette={current:['#F57C00','#FFB74D','#FFF1D5'],done:['#0F8B8D','#6CB9B9','#E0F8F7'],pending:['#0B3C49','#43818B','#BED0D5']};
const ns='http://www.w3.org/2000/svg',DURATION=4.85,MAX_QUEUE=3;
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const role=(s,i)=>i===s.step%9?'current':s.done.includes(i)?'done':'pending';
function snap(s,v){return {step:s.step,id:s.current.id,version:v,done:Array.from({length:9},(_,i)=>i).filter(i=>s.steps.has(s.round*9+i))}}
function valid(s){return !!s&&Number.isSafeInteger(s.step)&&s.step>=0&&s.step<50000&&Number.isSafeInteger(s.version)&&s.version>=0&&/^#[0-9]{3}$/.test(s.id)&&Array.isArray(s.done)&&s.done.length<=9&&new Set(s.done).size===s.done.length&&s.done.every(i=>Number.isInteger(i)&&i>=0&&i<9)}
function same(a,b){return a.step===b.step&&a.id===b.id&&a.done.join(',')===b.done.join(',')}
function plan(old,actual,state){
 if(!valid(old)||!valid(actual)||old.version>actual.version||old.step>=actual.step||actual.step-old.step>MAX_QUEUE)return [];
 if(state.steps.get(old.step)!==old.id)return [];
 const result=[];let prev=old;
 for(let n=old.step;n<actual.step;n++){
  if(!state.steps.has(n)||state.steps.get(n)!==prev.id)return [];
  const end=n+1===actual.step,nextStep=n+1,round=Math.floor(nextStep/9);
  const next=end?actual:{step:nextStep,id:state.steps.get(nextStep),version:actual.version,done:Array.from({length:9},(_,i)=>i).filter(i=>round*9+i<nextStep&&state.steps.has(round*9+i))};
  if(!valid(next))return [];
  result.push({from:prev,to:next,wrap:Math.floor(n/9)!==round});prev=next;
 }
 return result;
}
let active=null,memory=new Map();
function key(id){return 'mo-neural-v1:'+id}
function load(k){try{const x=JSON.parse(root.localStorage.getItem(k));if(valid(x)){memory.set(k,x);return x}}catch{}return memory.get(k)||null}
function save(k,s){memory.set(k,s);try{root.localStorage.setItem(k,JSON.stringify(s))}catch{}}
function node(tag,attrs={},parent){const e=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,String(v)));if(parent)parent.appendChild(e);return e}
function show(e,v){e.setAttribute('opacity',String(clamp(v)))}
function point(a,b,u,bend){const dx=b.x-a.x,dy=b.y-a.y,c={x:(a.x+b.x)/2-dy*bend,y:(a.y+b.y)/2+dx*bend},v=1-u;return {x:v*v*a.x+2*v*u*c.x+u*u*b.x,y:v*v*a.y+2*v*u*c.y+u*u*b.y}}
function pulse(p,t,center,strength){p.setAttribute('transform','translate('+center.x+' '+center.y+') scale('+(0.65+0.65*t)+')');show(p,Math.sin(Math.PI*clamp(t))*strength)}
function createFX(el){
 const g=el.querySelector('.sol-front-nodes').parentNode,layer=node('g',{class:'sol-transfer-layer','aria-hidden':'true','pointer-events':'none'});
 g.insertBefore(layer,g.querySelector('.sol-label-anchor'));
 const burst=(color,light)=>{const b=node('g',{opacity:0},layer);node('circle',{r:47,fill:'none',stroke:color,'stroke-width':2,class:'sol-fx-glow'},b);node('circle',{r:30,fill:color,opacity:.19,class:'sol-fx-soft'},b);node('circle',{r:17,fill:light,opacity:.16},b);return b};
 const warm=burst('#F57C00','#FFF1D5'),cool=burst('#0F8B8D','#E0F8F7'),impact=burst('#0F8B8D','#E0F8F7');
 const beam=node('g',{opacity:0},layer),trail=node('path',{fill:'none','stroke-width':8,class:'sol-fx-glow'},beam),line=node('path',{fill:'none','stroke-width':2.6},beam);
 const head=node('g',{},beam),halo=node('circle',{r:15,class:'sol-fx-soft'},head),ball=node('circle',{r:6.3},head),core=node('circle',{r:2.9,fill:'#F3F5F7'},head);
 const sparks=Array.from({length:8},()=>node('circle',{r:1.6,opacity:.7},beam));
 const ring=node('circle',{r:11,fill:'none','stroke-width':1.4,opacity:0},layer);
 return {layer,warm,cool,impact,beam,trail,line,head,halo,ball,core,sparks,ring};
}
function travel(f,a,b,u,bend,blue){
 const color=blue?'#0F8B8D':'#F57C00',light=blue?'#E0F8F7':'#FFF1D5';u=ease(u);
 const p=point(a,b,u,bend),start=Math.max(0,u-.36);
 let d='';for(let j=0;j<=10;j++){const q=point(a,b,start+(u-start)*j/10,bend);d+=(j?' L ':'M ')+q.x.toFixed(2)+' '+q.y.toFixed(2)}
 f.trail.setAttribute('d',d);f.line.setAttribute('d',d);f.trail.setAttribute('stroke',color);f.line.setAttribute('stroke',light);
 f.halo.setAttribute('fill',color);f.ball.setAttribute('fill',light);f.head.setAttribute('transform','translate('+p.x.toFixed(2)+' '+p.y.toFixed(2)+')');
 f.sparks.forEach((s,j)=>{const q=point(a,b,Math.max(0,u-j*.037),bend),v=Math.sin(j*2.4+u*8)*4;s.setAttribute('cx',q.x+v);s.setAttribute('cy',q.y-v);s.setAttribute('fill',light);s.setAttribute('opacity',String(Math.max(0,.9-j*.095)))});
 show(f.beam,1);
}
function cache(el,actual){
 return Array.from({length:9},(_,i)=>{
  const n=el.querySelector('.sol-node[data-orbit="'+i+'"]'),l=el.querySelector('.sol-label[data-orbit="'+i+'"]'),original=role(actual,i);
  if(!n||!l)throw Error('Órbita incompleta');
  const group=n.firstElementChild,sphere=n.querySelector('.sol-sphere'),attrs=[];
  n.querySelectorAll('[fill],[stroke]').forEach(e=>{for(const k of ['fill','stroke']){const v=e.getAttribute(k);if(v!==null)attrs.push([e,k,v])}});
  const orbit=[];el.querySelectorAll('.sol-trail[data-orbit="'+i+'"]').forEach(e=>{e.parentNode.querySelectorAll('path').forEach(p=>orbit.push(p))});
  return {n,l,group,attrs,orbit,original,r:Number(sphere.getAttribute('r')),last:null}
 })
}
function setRole(c,state){
 if(c.last===state)return;c.last=state;
 const base=palette[c.original],to=palette[state];
 for(const [e,k,v] of c.attrs){const i=base.indexOf(v);e.setAttribute(k,i>=0?to[i]:v==='url(#sol-'+c.original+')'?'url(#sol-'+state+')':v)}
 for(const k of ['current','done','pending']){c.n.classList.toggle('sol-'+k,k===state);c.l.classList.toggle('sol-label-'+k,k===state)}
 c.group.setAttribute('transform','scale('+((state==='current'?15:state==='done'?13:11)/c.r).toFixed(4)+')');
 for(const p of c.orbit){for(const k of ['current','done','pending']){if(p.classList.contains('sol-orbit'))p.classList.toggle('sol-orbit-'+k,k===state);if(p.classList.contains('sol-trail'))p.classList.toggle('sol-trail-'+k,k===state)}p.setAttribute('stroke',to[1])}
}
function paint(s){active.c.forEach((c,i)=>setRole(c,role(s,i)));active.el.dataset.visualStep=String(s.step)}
function clean(){if(!active)return;active.el.removeAttribute('data-neural-running');active.el.removeAttribute('data-neural-phase');active.c.forEach(c=>c.n.classList.remove('sol-depleted','sol-charging','sol-absorbing'));if(active.fx)active.fx.layer.remove();active=null}
function settle(){if(!active)return;const a=active;paint(a.actual);save(a.k,a.actual);clean()}
function attach(el,owner,state,v){
 clean();const actual=snap(state,v),k=key(owner),old=load(k),jobs=plan(old,actual,state);
 if(!jobs.length){if(!valid(old)||old.version<=actual.version)save(k,actual);return}
 const c=cache(el,actual);active={el,k,actual,jobs,c,fx:createFX(el),start:null,index:0};
 paint(jobs[0].from);el.setAttribute('data-neural-running','');show(active.fx.beam,0);
}
function frame(el,t,pts){
 const a=active;if(!a||a.el!==el||!el.isConnected)return;
 if(document.hidden||el.hasAttribute('data-motion-paused'))return;
 if(root.matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('holo-still')){settle();return}
 if(a.start===null)a.start=t;let x=Math.max(0,t-a.start);
 if(x>=DURATION){
  const job=a.jobs[a.index];paint(job.to);save(a.k,job.to);a.index++;
  if(a.index>=a.jobs.length){settle();return}
  a.start=t;x=0;paint(a.jobs[a.index].from)
 }
 const j=a.jobs[a.index],i=j.from.step%9,n=j.to.step%9,old=a.c[i],next=a.c[n],f=a.fx,p=pts[i],q=pts[n],warm={x:37,y:0},cool={x:-37,y:0};
 const phase=x<.55?'gather':x<1.48?'inbound':x<2.12?'process':x<3.12?'return':x<3.62?'consolidate':x<4.48?'outbound':'ignite';
 const changed=a.phase!==phase||a.phaseIndex!==a.index;if(changed){a.phase=phase;a.phaseIndex=a.index;el.dataset.neuralPhase=phase;a.c.forEach(c=>c.n.classList.remove('sol-depleted','sol-charging','sol-absorbing'));if(phase==='gather')old.n.classList.add('sol-absorbing');if(['inbound','process','return'].includes(phase))old.n.classList.add('sol-depleted');if(phase==='consolidate'){setRole(old,'done');old.n.classList.add('sol-charging')}if(phase==='outbound'){setRole(old,'done');if(j.wrap)a.c.forEach(c=>setRole(c,'pending'))}if(phase==='ignite'){paint(j.to);next.n.classList.add('sol-charging')}}
 [f.warm,f.cool,f.impact,f.beam,f.ring].forEach(e=>show(e,0));
 if(phase==='gather')pulse(f.warm,x/.55,p,.65);
 else if(phase==='inbound')travel(f,p,warm,(x-.55)/.93,.24,false);
 else if(phase==='process'){pulse(f.warm,(x-1.48)/.64,warm,1);pulse(f.cool,clamp((x-1.67)/.45),cool,.9)}
 else if(phase==='return')travel(f,cool,p,x-2.12,-.33,true);
 else if(phase==='consolidate')pulse(f.impact,(x-3.12)/.5,p,1);
 else if(phase==='outbound'){pulse(f.warm,clamp((x-3.62)/.86),warm,.4);travel(f,warm,q,(x-3.62)/.86,.26,false)}
 else pulse(f.warm,(x-4.48)/.37,q,.95);
}
function seed(owner,state,v){const k=key(owner);if(!load(k))save(k,snap(state,v))}
function motion(el,reduce){if(active&&active.el===el&&reduce)settle()}
root.addEventListener('storage',e=>{if(active&&e.key===active.k){const seen=load(active.k);if(valid(seen)&&seen.version>=active.actual.version&&same(seen,active.actual))settle()}});
root.MO_NEURAL={attach,frame,motion,seed,detach:clean,snap,plan,valid,role,duration:DURATION};
})(window);
