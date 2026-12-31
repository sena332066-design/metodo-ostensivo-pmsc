'use strict';
const {spawn}=require('node:child_process'),assert=require('node:assert/strict');
const uid=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
function sql(s){return new Promise((resolve,reject)=>{let out='',err='';const p=spawn('psql',['-Atq','-v','ON_ERROR_STOP=1','-c',s]);p.stdout.on('data',b=>out+=b);p.stderr.on('data',b=>err+=b);p.on('error',reject);p.on('close',code=>resolve({code,out:out.trim(),err}))})}
async function ok(s){const r=await sql(s);assert.equal(r.code,0,r.err);return r.out}
const reserve=(actor,key,fp,cap=100)=>sql("set role service_role;select * from professor_nexus.reserve('"+uid(actor)+"','"+uid(key)+"','"+fp.repeat(64)+"','fixture',1,"+cap+")");
(async()=>{
 await ok("insert into professor_nexus.members values "+[4,5,6,7].map(n=>"('"+uid(n)+"','student',true)").join(',')+";update professor_nexus.settings set accepting=true,budget_microusd=100000");
 const d=await Promise.all([reserve(4,101,'a'),reserve(4,101,'a')]);assert.ok(d.every(x=>x.code===0),JSON.stringify(d));assert.equal(d[0].out.split('|')[0],d[1].out.split('|')[0]);assert.deepEqual(d.map(x=>x.out.split('|')[2]).sort(),['f','t']);
 await ok("select professor_nexus.finish('"+uid(4)+"','"+d[0].out.split('|')[0]+"','cancelled',0)");
 const r=await Promise.all([reserve(5,102,'b'),reserve(5,103,'c')]);assert.equal(r.filter(x=>x.code===0).length,1);assert.match(r.find(x=>x.code!==0).err,/ALREADY_INFLIGHT/);await ok("select professor_nexus.finish('"+uid(5)+"','"+r.find(x=>x.code===0).out.split('|')[0]+"','cancelled',0)");
 await ok("update professor_nexus.settings set budget_microusd=spent_microusd+100");
 const b=await Promise.all([reserve(6,104,'d'),reserve(7,105,'e')]);assert.equal(b.filter(x=>x.code===0).length,1);assert.match(b.find(x=>x.code!==0).err,/BUDGET_LIMIT/);const n=b.findIndex(x=>x.code===0);await ok("select professor_nexus.finish('"+uid(n===0?6:7)+"','"+b[n].out.split('|')[0]+"','cancelled',0)");
 console.log('PN_CONCURRENCY_PASS 3 simultaneous scenarios: idempotency, per-user inflight, global budget');
})().catch(e=>{console.error(e);process.exitCode=1});
