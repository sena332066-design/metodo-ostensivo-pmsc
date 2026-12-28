'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('app.js','utf8'),a=src.indexOf('/* MCO R4:'),b=src.indexOf('var mcoSolarObserver=',a);
assert.ok(a>=0&&b>a);
const base=fs.readFileSync('base.js','utf8'),ctx=vm.createContext({window:{},console,Date,Math});vm.runInContext(base,ctx);
vm.runInContext(fs.readFileSync('mo-cycle-core.js','utf8'),ctx);
vm.runInContext('const BASE=window.MO_BASE;const topic=id=>BASE.find(x=>x.id===id);const uid=()=>{throw Error("key required")};const {MCO_DISC,MCO_LABELS,mcoLink,mcoState,mcoTransition,mcoDelete,mcoPlan,mcoEntryPlan}=window.MO_CYCLE.create(BASE,topic,uid);'+src.slice(a,b)+';globalThis.test={MCO_DISC,MCO_SOL_ORBITS,mcoSolarPosition,mcoSolarTrail,mcoSolarLayout,mcoState,mcoPlan,mcoDelete,mcoEntryPlan};',ctx);
const t=ctx.test,ck=(name,ok)=>{assert.ok(ok,name);count++};let count=0;
ck('nove disciplinas',t.MCO_DISC.length===9&&new Set(t.MCO_DISC).size===9);ck('nove planos',t.MCO_SOL_ORBITS.length===9&&new Set(t.MCO_SOL_ORBITS.map(x=>x[2])).size===9);ck('179 IDs preservados',ctx.window.MO_BASE.length===179&&new Set(ctx.window.MO_BASE.map(x=>x.id)).size===179);
for(let time=0;time<=100;time+=5){const l=t.mcoSolarLayout(time,Math.round(time/5)%9);ck('nove pontos e nomes '+time,l.pts.length===9&&l.labels.length===9);l.pts.forEach((p,i)=>{const [rx,ry,tilt]=t.MCO_SOL_ORBITS[i],a=tilt*Math.PI/180,x=p.x*Math.cos(a)+p.y*Math.sin(a),y=-p.x*Math.sin(a)+p.y*Math.cos(a),q=l.labels[i];ck('posição na elipse',Math.abs((x/rx)**2+(y/ry)**2-1)<1e-9);ck('limite de rótulo',Number.isFinite(q.x)&&Number.isFinite(q.y)&&Math.abs(q.x)+q.w/2<=249.01&&Math.abs(q.y)+q.h/2<=249.01);ck('âncora local',Math.hypot(q.x-p.x,q.y-p.y)<120);ck('trilhas válidas',t.mcoSolarTrail(i,p.u).every(d=>d===''||/^M [-0-9.]+ [-0-9.]+ A /.test(d)))});}
let rs=[],seq=0,key=()=>String(++seq);
for(let i=0;i<9;i++){const s=t.mcoState(rs),p=t.mcoPlan(rs,{step:s.step,subject:s.current.id},'b',2,7,3,'2026-12-27',key);ck('disciplina sequencial',s.current.disciplina===t.MCO_DISC[i]);ck('duas atividades e avanço único',p.added.length===2&&t.mcoState(p.next).step===i+1&&p.added[0].r+p.added[1].r===3);rs=p.next}
ck('ciclo completo',t.mcoState(rs).cycles===1&&t.mcoState(rs).step===9);
const before=JSON.stringify(rs),s=t.mcoState(rs);assert.throws(()=>t.mcoPlan(rs,{step:s.step-1,subject:s.current.id},'t',1,0,0,'2026-12-27',key));ck('rejeita etapa antiga sem mutação',JSON.stringify(rs)===before);
const last=rs.slice(-2),one=t.mcoDelete(rs,last[0].key,key),two=t.mcoDelete(one,last[1].key,key);ck('remoção parcial preserva etapa',t.mcoState(one).step===9);ck('reabertura preserva identidade',t.mcoState(two).step===8&&t.mcoState(two).current.id===last[0].subject&&t.mcoState(two).cycles===0);
console.log('ORBIT_CORE_PASS '+count+' checks');