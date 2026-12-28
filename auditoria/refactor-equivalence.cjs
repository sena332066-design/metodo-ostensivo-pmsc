'use strict';
const fs=require('node:fs'),cp=require('node:child_process'),vm=require('node:vm'),assert=require('node:assert/strict');
const BASELINE='b35b773a91346070764db2a2225b6e5d39cb0601',old=cp.execFileSync('git',['show',BASELINE+':app.js'],{encoding:'utf8'}),now=fs.readFileSync('app.js','utf8'),matrix=fs.readFileSync('base.js','utf8'),cycle=fs.readFileSync('mo-cycle-core.js','utf8'),search=fs.readFileSync('mo-search-core.js','utf8');
const cut=(s,a,b)=>{let x=s.indexOf(a),y=s.indexOf(b,x);assert.ok(x>=0&&y>x);return s.slice(x,y)};
const oldCycle=cut(old,'const MCO_DISC=','/* MCO R4:'),oldSearch=cut(old,'function searchNorm(','function studyMatches('),norm=old.match(/function norm\(x\)\{[^}]*\}/)[0];
assert.ok(cycle.includes(oldCycle.replace('let mcoDraft=null;\n','')));assert.ok(search.includes(oldSearch)&&search.includes(norm));
const ctx=vm.createContext({window:{},console});vm.runInContext(matrix,ctx);
vm.runInContext('const BASE=window.MO_BASE;const topic=id=>BASE.find(x=>x.id===id);const uid=()=>{throw Error("test requires deterministic key")};'+oldCycle+norm+oldSearch+';globalThis.oldAPI={MCO_DISC,MCO_LABELS,mcoLink,mcoState,mcoTransition,mcoDelete,mcoPlan,mcoEntryPlan,intelligentSearch};',ctx);
vm.runInContext(cycle+'\n'+search+';globalThis.newAPI={...window.MO_CYCLE.create(BASE,topic,uid),intelligentSearch:window.MO_SEARCH.create(BASE)};',ctx);
const a=ctx.oldAPI,b=ctx.newAPI,base=ctx.window.MO_BASE;let n=0,queries=0,cycleChecks=0;
function normalize(v){return JSON.stringify(v,(_,x)=>Object.prototype.toString.call(x)==='[object Map]'?[...x]:x)}
function same(name,x,y){assert.equal(normalize(x),normalize(y),name);n++}
function outcome(fn){try{return {value:fn()}}catch(e){return {error:e.message}}}
function compare(name,fn,...args){const orig=normalize(args),x=outcome(()=>a[fn](...args)),y=outcome(()=>b[fn](...args));same(name,x,y);assert.equal(normalize(args),orig,'mutation '+name);cycleChecks++;return x.value}
const querySet=new Set(['','#','#000','#180','#23','023','23','art. 13-A','CPP art. 4º a 23','CPP art. 13-A e 13-B','CP art. 121','CPM art. 9','CF art. 5º','CTB art. 165-A','Lei 11.343/2006','11.340/2006','408/PMSC/2024','jurisprudência','não existe']);
for(const x of base){querySet.add(x.id);querySet.add(x.id.slice(1));querySet.add(x.assunto);querySet.add(x.disciplina);for(const m of x.assunto.matchAll(/\b(?:arts?|artigos?)\.?\s*\d+(?:\s*-\s*[a-z])?/gi))querySet.add(m[0]);}
const scopes=['',...new Set(base.map(x=>x.disciplina)),'Inexistente'];
for(const q of querySet)for(const d of scopes){same('search '+q+' / '+d,a.intelligentSearch(q,d).map(x=>x.id),b.intelligentSearch(q,d).map(x=>x.id));queries++}
same('all ids',base.map(x=>x.id),b.intelligentSearch('').map(x=>x.id));assert.equal(base.length,179);
same('disciplines',a.MCO_DISC,b.MCO_DISC);same('labels',a.MCO_LABELS,b.MCO_LABELS);
let rs=[],seed=0;
const keyFor=()=>{let j=0,id=++seed;return ()=>id+'-'+(++j)};
for(let i=0;i<54;i++){const s=compare('state '+i,'mcoState',rs),mode=['t','a','b'][i%3],args=[rs,{step:s.step,subject:s.current.id},mode,i%4+1,7,3,'2026-12-27'];const k=keyFor(),k2=keyFor(); // same explicit key generators per version
const id='step-'+i;const p1=a.mcoPlan(...args,(()=>{let j=0;return ()=>id+'-'+(++j)})()),p2=b.mcoPlan(...args,(()=>{let j=0;return ()=>id+'-'+(++j)})());same('plan '+i,p1,p2);cycleChecks++;compare('transition '+i,'mcoTransition',rs,p1.next);rs=p1.next;
compare('stale '+i,'mcoPlan',rs,{step:s.step,subject:s.current.id},'t',1,0,0,'2026-12-27',()=>id+'-stale');}
const s=compare('final state','mcoState',rs);assert.equal(s.step,54);assert.equal(s.cycles,6);
const last=rs.at(-1);const p1=a.mcoDelete(rs,last.key,()=> 'delete'),p2=b.mcoDelete(rs,last.key,()=> 'delete');same('delete',p1,p2);cycleChecks++;compare('after delete','mcoState',p1);
const c=a.mcoState([]),manual={kind:'rev',subject:c.current.id,r:2,a:0,e:0,date:'2026-12-27'};compare('manual','mcoEntryPlan',[],manual,null,()=> 'manual');
for(const bad of [null,{},[{...manual,key:'bad',r:-1}],[{...manual,key:'bad',date:'2026-02-31'}],[{...manual,key:'bad'},{...manual,key:'bad'}]])compare('invalid records','mcoState',bad);
for(const args of [[{},'t',1,0,0,'2026-12-27'],[{step:0,subject:c.current.id},'x',1,0,0,'2026-12-27'],[{step:0,subject:c.current.id},'a',0,0,0,'2026-12-27'],[{step:0,subject:c.current.id},'t',1,0,0,'2026-02-31']])compare('invalid plan','mcoPlan',[],...args,()=> 'invalid');
assert.equal(cut(now,'/* MCO R4:','function studyMatches(').includes('function mcoState('),false);
assert.equal(cut(now,'/* MCO R4:','var mcoSolarObserver='),cut(old,'/* MCO R4:','var mcoSolarObserver='));
console.log('OCO_REFACTOR_PASS',JSON.stringify({comparisons:n,search:queries,cycle:cycleChecks,topics:base.length,cycles:s.cycles,logicExtractedIdentically:true}));
