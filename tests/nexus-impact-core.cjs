'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),core=require('../nexus-impact-core.js');
const map=JSON.parse(fs.readFileSync('nexus-sentinel/integral-impact-map.json','utf8')),baseText=fs.readFileSync('base.js','utf8'),base=JSON.parse(baseText.slice(baseText.indexOf('['),baseText.lastIndexOf(']')+1));
const fp='a'.repeat(64),now=Date.parse('2026-12-31T12:00:00Z'),at=new Date(now-60000).toISOString();
const sources=core.sources.map(source=>({source,latest:{status:'BASELINE'},valid:{hash:fp,captured_at:at}}));
const data={scope:'R82_FOUR_SOURCES_READ_ONLY',sources,records:map.baseline,events:[],event_total:0};
let count=0;function ck(x){assert.ok(x);count++}function eq(a,b){assert.deepEqual(a,b);count++}
const result=core.analyze(map,data,now);
eq(result.perId.length,179);eq(result.references.length,913);eq(result.events.length,0);eq(result.history,29);eq(base.length,179);
for(const x of result.perId){const b=base.find(b=>b.id===x.id);eq(x.assunto,b.assunto);eq(x.disciplina,b.disciplina);if(x.category==='NAO_JURIDICO')eq(x.references.length,0)}
const get=(s,k)=>result.references.find(x=>x.source===s&&x.key===k);
for(const [k,id] of [['1','#016'],['17-A','#016'],['21','#016'],['22','#015'],['23-A','#015'],['40','#015'],['50','#074'],['76','#074'],['90','#073'],['105-A','#073'],['109-C','#073']])eq(get('DC-02','ART:'+k).ids,[id]);
for(const k of ['41','49','77','89','91','104-A','110'])eq(get('DC-02','ART:'+k).ids,[]);
for(const k of ['META','ADCT','DOCUMENTO_INTEGRAL'])eq(get('DC-02',k).ids,[]);
eq(get('N82-LCP','documento').ids,['#054']);for(const x of result.references.filter(x=>x.source==='N82-BOPM')){eq(x.ids,['#065']);eq(x.level,'CANDIDATO_INDICE')}
for(const [k,id] of [['231','#138'],['630','#006'],['676','#059'],['600','#017'],['575','#014'],['500','#148'],['127','#106']])ck(get('N82-STJ-SUMULAS',k).ids.includes(id));
eq(get('N82-STJ-SUMULAS','1').ids,[]);eq(get('N82-STJ-SUMULAS','7').ids,[]);eq(get('N82-STJ-SUMULAS','512').level,'HISTORICO_CANCELAMENTO');
for(const [k,v] of Object.entries(map.specific)){const a=map.baseline.find(x=>x.source==='N82-STJ-SUMULAS'&&x.key===k);eq(a.fingerprint,v.fingerprint);ck(v.ids.every(id=>get('N82-STJ-SUMULAS',k).ids.includes(id)))}
const mk=(s,k,kind='CONTEUDO_ALTERADO_REVISAR')=>{const a=map.baseline.find(x=>x.source===s&&x.key===k);return {source:s,key:k,kind,run_key:'1234-1',captured_at:at,before_fp:a.fingerprint,after_fp:'b'.repeat(64),before_branch:a.branch,after_branch:a.branch,before_mark:a.mark,after_mark:a.mark}};
const events=[mk('DC-02','ART:22'),mk('DC-02','DOCUMENTO_INTEGRAL'),mk('N82-LCP','documento'),mk('N82-BOPM',map.baseline.find(x=>x.source==='N82-BOPM').key),mk('N82-STJ-SUMULAS','630'),mk('N82-STJ-SUMULAS','1')];
const changed=core.analyze(map,{...data,events,event_total:6},now);
eq(changed.events[0].ids,['#015']);eq(changed.events[1].ids,[]);eq(changed.events[2].ids,['#054']);eq(changed.events[3].ids,['#065']);ck(changed.events[4].ids.includes('#006'));eq(changed.events[4].after.ids,['#165']);eq(changed.events[5].ids,[]);
const onlyNew={...events[4],key:'677',kind:'NOVO_REGISTRO',before_fp:null,before_branch:null,before_mark:null,after_branch:'DIREITO PROCESSUAL PENAL'};
eq(core.analyze(map,{...data,events:[onlyNew],event_total:1},now).events[0].ids,['#123']);
const st=core.analyze(map,{...data,sources:sources.map((s,i)=>i===0?{...s,latest:{status:'FALHA'}}:i===1?{...s,valid:{...s.valid,captured_at:'2026-12-20T00:00:00Z'}}:s)},now);
eq(st.sourceStates[0].state,'FALHA');eq(st.sourceStates[1].state,'ATRASADA');eq(st.references.length,913);
for(const invalid of [{...data,records:[...data.records,data.records[0]]},{...data,events:[events[0],events[0]],event_total:2},{...data,scope:'wrong'},{...data,events:[{...events[0],kind:'garbage'}],event_total:1}]){assert.throws(()=>core.analyze(map,invalid,now));count++}
console.log('R82_IMPACT_CORE_PASS',count,'checks',JSON.stringify({ids:179,records:913,mapped:result.mapped,unlinked:result.unlinked,linkedIds:result.linkedIds,cancelled:result.history,levels:Object.fromEntries([...new Set(result.references.map(x=>x.level))].map(l=>[l,result.references.filter(x=>x.level===l).length]))}));
