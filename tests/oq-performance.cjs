'use strict';
const assert=require('node:assert/strict'),{build,series,total,diagnose,trend}=require('../ostensivas-grafico.js');
let n=0;const eq=(x,y,m)=>{assert.deepEqual(x,y,m);n++};
const qs=[],at=[],ret=[];function batch(id,sub,num,ok,ca=0,caOk=0,banco='principal'){for(let i=0;i<num;i++){const q=id+'-'+i;qs.push({id:q,subject:sub,banco,...(sub==='#008'?{curriculum:'verbos-v1'}:{})});at.push({question_id:q,subject:sub,block_id:id,created_at:'2026-12-'+id.slice(1,3)+'T12:00:00Z',ok:i<ok,retest:false,diag:i>=ok?'Lacuna':''});if(i<ca)at.push({...at.at(-1),ok:i<caOk,retest:true,diag:''})}}
batch('b19','#001',10,4);batch('b20','#001',10,9);batch('b22','#004',10,6);batch('b24','#008',10,4,6,0);batch('b27','#007',10,6,4,2);batch('b28','#001',6,5,0,0,'reforco');
let d=build(at.reverse(),qs,ret);
const t=(k,sub='all',n=10)=>total(series(d,k,sub,n));
eq(t('first'),{a:29,n:50,e:21,p:58},'precision');eq(t('ca'),{a:2,n:10,e:8,p:20},'CA');eq(t('ref'),{a:5,n:6,e:1,p:100*5/6},'ref');eq(t('ret').p,null);eq(t('repeat').n,0);
eq(series(d,'first','all',10).map(b=>[b.a,b.n]),[[4,10],[9,10],[6,10],[4,10],[6,10]]);
eq(t('first','#007'),{a:6,n:10,e:4,p:60});eq(t('ca','#007'),{a:2,n:4,e:2,p:50});eq(t('ref','#007').n,0);
eq(diagnose(series(d,'first','all',10)),{errors:21,known:21,unknown:0,items:[['Lacuna',21]]});eq(diagnose(series(d,'ca','all',10)),{errors:8,known:0,unknown:8,items:[]});
eq(trend(series(d,'first','all',10)),null);
at.push({...at.find(a=>a.question_id==='b19-0'&&!a.retest),block_id:'new',created_at:'2026-12-29T12:00:00Z',ok:true});
ret.push({source_id:'b19-0',origin_block:'b19',stage:1,ok:true,answered_at:'2026-12-20T12:00:00Z'},{source_id:'b19-0',origin_block:'b19',stage:3,ok:false,answered_at:'2026-12-22T12:00:00Z'});
d=build(at,qs,ret);eq(t('first').n,50);eq(t('repeat').n,1);eq(t('ret'),{a:1,n:2,e:1,p:50});eq(series(d,'ret','#001',10).length,1);eq(series(d,'first','all',2).map(x=>x.id),['b24','b27']);eq(build(at,qs,null).retAvailable,false);
const mixed=build([{...at.find(a=>a.question_id==='b19-0'&&!a.retest),block_id:'mixed'},{...at.find(a=>a.question_id==='b20-0'&&!a.retest),block_id:'mixed',subject:'#001'}],qs,[]);eq(total(series(mixed,'first','#001',10)).n,2);
const reverseCA=build([{...at.find(a=>a.question_id==='b24-0'&&a.retest),created_at:'2026-12-24T10:00:00Z'},at.find(a=>a.question_id==='b24-0'&&!a.retest)],qs,[]);eq(total(series(reverseCA,'ca','all',10)).n,1);eq(total(series(reverseCA,'first','all',10)).n,1);
const qx=[],ax=[];for(let i=0;i<14;i++){qx.push({id:'q'+i,subject:'#001',banco:'principal'});ax.push({question_id:'q'+i,block_id:'m'+i,subject:'#001',created_at:new Date(Date.UTC(2026,11,i+1)).toISOString(),retest:false,ok:i>=10,diag:''})}
d=build(ax,qx,[]);eq(t('first').n,10);eq(t('first','all',0).n,14);eq(t('first').a,4);eq(trend(series(d,'first','all',10)).delta,100-100/3);eq(diagnose(series(d,'first','all',10)).unknown,6);
eq(build([{...ax[0],question_id:'missing'}],qx,[]).excluded,1);eq(build([{...ax[0],ok:null}],qx,[]).excluded,1);
// Exposição duplicada não aumenta o número de questões inéditas.
const distinct=Array.from({length:46},(_,i)=>({id:'distinct'+i,subject:'#001',banco:'principal'}));
const first=distinct.map((q,i)=>({question_id:q.id,subject:q.subject,block_id:'orig'+Math.floor(i/10),created_at:'2026-12-01T12:00:00Z',retest:false,ok:i<26,diag:''}));
const later=first.slice(0,4).map((x,i)=>({...x,block_id:'repetition',created_at:'2026-12-02T12:00:00Z',ok:i<3}));
d=build([...first,...later],distinct,[]);eq(t('first'),{a:26,n:46,e:20,p:100*26/46});eq(t('repeat'),{a:3,n:4,e:1,p:75});
const archived=qs.filter(q=>q.subject==='#008').map(q=>({...q,curriculum:null}));const prior=at.filter(a=>a.subject==='#008');const legacy=build(prior,archived,[]);eq(total(series(legacy,'first','#008',10)).n,0,'old curriculum not current');eq(total(series(legacy,'ca','#008',10)).n,0,'old retests not current');
console.log('OQ_PERFORMANCE_CORE_PASS '+n+' checks');