'use strict';
const {Pool}=require('pg'),a=require('node:assert/strict'),crypto=require('node:crypto'),{repository}=require('./repository.cjs'),f=require('./fixture.cjs'),s=require('./aocp.cjs'),{reserveCost}=require('./pilot-budget.cjs'),{createServer}=require('./server.cjs');
if(process.env.PGHOST!=='127.0.0.1'||process.env.PGDATABASE!=='pn_fixture'||process.env.PGPORT!=='5432')throw Error('DISPOSABLE_ONLY');
const config={host:'127.0.0.1',port:5432,database:'pn_fixture',max:4,connectionTimeoutMillis:3000,statement_timeout:5000,idleTimeoutMillis:1000};
const root=new Pool({...config,user:'postgres',password:'pn_fixture'}),pool=new Pool({...config,user:'pn_pilot',password:'pn_pilot_fixture'}),r=repository(pool);
const id=()=>crypto.randomUUID(),fp=()=>crypto.randomBytes(32).toString('hex'),u=id(),v=id(),w=id(),sess=id();let n=0;
const ck=(x,m)=>{a.ok(x,m);n++},err=async(p,regex)=>{await a.rejects(p,regex);n++};
(async()=>{try{
 for(const x of [u,v,w])await root.query("insert into professor_nexus.members values($1,'admin',true)",[x]);
 await root.query("insert into professor_nexus.rubrics values($1,1,'{}',true)",[s.rubricId]);
 await root.query("insert into auth.sessions values($1,$2,null)",[sess,u]);
 ck(await r.enabled(u),'real pg member');ck(await r.sessionActive(u,sess),'session query');ck(!await r.sessionActive(v,sess),'session owner');await err(r.enabled("x';drop table professor_nexus.members;--"),/DB_ERROR/);
 await err(pool.query('select * from public.pn_unrelated_secret'),/permission denied/);await err(pool.query("select professor_nexus.recover_simulation()"),/permission denied/);
 const priv=await pool.query("select rolsuper,rolbypassrls from pg_roles where rolname=current_user");ck(!priv.rows[0].rolsuper&&!priv.rows[0].rolbypassrls,'no bypass');
 await err(r.reserve(u,id(),fp(),s.rubricId,1,1),/PROVIDER_DISABLED/);
 await root.query("update professor_nexus.settings set accepting=true,budget_microusd=5000000");
 const app=createServer({repo:r,verify:async t=>t==='fixture-token'?{id:u,sessionId:sess}:null,provider:f.provider(),simulation:true});await new Promise(x=>app.listen(0,'127.0.0.1',x));
 try{const url='http://127.0.0.1:'+app.address().port;const requestKey=id(),theme='SIMULAÇÃO 1',h={Authorization:'Bearer fixture-token','Content-Type':'application/json'};const pre=await fetch(url+'/v1/native/prepare',{method:'POST',headers:h,body:JSON.stringify({requestKey,theme})});ck(pre.status===200,'prepare via pg');const p=await pre.json();const done=await fetch(url+'/v1/corrections',{method:'POST',headers:h,body:JSON.stringify({requestKey,theme,proof:p.proof,expiry:p.expiry,confirmed:true})});ck(done.status===201,'correction via pg');const out=await done.json();ck(out.report.total===15.95,'audited');ck((await r.history(u)).length===1,'history');ck((await r.history(v)).length===0,'isolated');ck((await root.query('select count(*)::int n from professor_nexus.private_images')).rows[0].n===0,'purged');}finally{await new Promise(x=>app.close(x))}
 const stage={inputTokens:4000,outputTokens:2000,inputMicrousdPerMillion:1000000,outputMicrousdPerMillion:5000000},cap=reserveCost([stage,stage]);
 const k=id(),hash=fp(),j=await r.reserve(u,k,hash,s.rubricId,1,cap);const same=await r.reserve(u,k,hash,s.rubricId,1,cap);ck(same.reused&&same.job_id===j.job_id,'idempotent');ck(await r.claim(u,j.job_id),'claim');ck(!await r.claim(v,j.job_id),'foreign claim');ck(await r.put(u,j.job_id,f.bytes,'image/png'),'binary');ck(await r.read(v,j.job_id)===null,'foreign bytes');ck((await r.read(u,j.job_id)).equals(f.bytes),'bytea');ck(await r.purge(u,j.job_id),'purge');
 await r.finish(u,j.job_id,'reconcile',null,null);await err(r.reserve(u,id(),fp(),s.rubricId,1,cap),/ALREADY_INFLIGHT/);await r.finish(u,j.job_id,'failed',14000,null);await r.finish(u,j.job_id,'failed',14000,null);
 ck(Number((await root.query('select spent_microusd from professor_nexus.settings')).rows[0].spent_microusd)===14000,'cost once, simulated');
 await root.query('update professor_nexus.settings set budget_microusd=spent_microusd+$1',[cap]);
 const pair=await Promise.allSettled([r.reserve(v,id(),fp(),s.rubricId,1,cap),r.reserve(w,id(),fp(),s.rubricId,1,cap)]);ck(pair.filter(x=>x.status==='fulfilled').length===1,'atomic budget');ck(pair.find(x=>x.status==='rejected').reason.message==='BUDGET_LIMIT','budget rejection');const i=pair.findIndex(x=>x.status==='fulfilled'),actor=i===0?v:w,job=pair[i].value.job_id;await r.claim(actor,job);await r.finish(actor,job,'failed',cap+1,null);ck(!(await root.query('select accepting from professor_nexus.settings')).rows[0].accepting,'overrun kill switch');
 console.log('PN_DRY_DRIVER_PASS '+n+' checks: pg real, limited role, HTTP fixture, bytea, atomic simulated budget, reconciliation, no paid API');
 }finally{await Promise.all([pool.end(),root.end()])}})().catch(e=>{console.error(e);process.exitCode=1});
