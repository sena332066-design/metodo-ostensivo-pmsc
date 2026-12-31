'use strict';
// Test-only adapter. Uses subprocess psql against the disposable CI database, never production.
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process'),crypto=require('node:crypto'),{createServer,authSupabase}=require('./server.cjs'),s=require('./aocp.cjs'),f=require('./fixture.cjs');
if(process.env.PGDATABASE!=='pn_fixture'||process.env.PGHOST!=='127.0.0.1')throw Error('DISPOSABLE_DB_ONLY');
const esc=x=>"'"+String(x).replaceAll("'","''")+"'";
const uid=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const a=uid(11),b=uid(12),admin=uid(13),blocked=uid(14),sessions=new Map([[a,uid(21)],[b,uid(22)],[admin,uid(23)],[blocked,uid(24)]]);
function query(q,role=true){
 try{return execFileSync('psql',['-X','-Atq','-v','ON_ERROR_STOP=1','-c',(role?'set role service_role;':'')+q],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()}
 catch(e){const err=String(e.stderr);const code=['ACCESS_DENIED','WEEKLY_LIMIT','BUDGET_LIMIT','ALREADY_INFLIGHT','IDEMPOTENCY_CONFLICT','PROVIDER_DISABLED','RUBRIC_UNAPPROVED'].find(x=>err.includes(x));throw Error(code||'DB_ERROR')}
}
const qf=(name,args)=>'professor_nexus.'+name+'('+args.join(',')+')';
const one=(name,args)=>query('select '+qf(name,args));
const repo={
 enabled:x=>query('select exists(select 1 from professor_nexus.members where actor='+esc(x)+' and enabled)')==='t',
 history:x=>JSON.parse(query("select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from "+qf('history',[esc(x)])+" t")),
 reserve:(x,k,fp,r,v,cap)=>JSON.parse(query('select row_to_json(t) from '+qf('reserve',[esc(x),esc(k),esc(fp),esc(r),v,cap])+' t')),
 claim:(x,id)=>one('claim',[esc(x),esc(id)])==='t',
 put:(x,id,bytes,mime)=>one('image_put',[esc(x),esc(id),"decode("+esc(bytes.toString('base64'))+",'base64')",esc(mime)])==='t',
 read:(x,id)=>{const z=query("select encode(body,'hex') from "+qf('image_read',[esc(x),esc(id)]));return z?Buffer.from(z,'hex'):null},
 purge:(x,id)=>one('image_purge',[esc(x),esc(id)])==='t',
 finish:(x,id,state,cost,report)=>one('finish',[esc(x),esc(id),esc(state),cost===null?'null':cost,report===null?'null':esc(JSON.stringify(report))+'::jsonb'])
};
const key=crypto.randomBytes(32);
const sign=(p)=>{const data=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify(p)).toString('base64url');return data+'.'+crypto.createHmac('sha256',key).update(data).digest('base64url')};
const token=(x,over={})=>sign({sub:x,session_id:sessions.get(x),iss:'https://fixture.invalid/auth/v1',role:'authenticated',aud:'authenticated',is_anonymous:false,exp:Math.floor(Date.now()/1000)+600,...over});
const fakeAuth=async(url,options)=>{
 assert.equal(url,'https://fixture.invalid/auth/v1/user');assert.equal(options.redirect,'error');assert.equal(options.headers.apikey,'fixture-publishable');
 const t=options.headers.Authorization.slice(7),p=t.split('.');const expect=crypto.createHmac('sha256',key).update(p[0]+'.'+p[1]).digest('base64url');
 if(p[2]!==expect)return {ok:false};const v=JSON.parse(Buffer.from(p[1],'base64url'));return {ok:true,json:async()=>({id:v.sub,is_anonymous:v.is_anonymous})};
};
const verify=authSupabase({url:'https://fixture.invalid/',key:'fixture-publishable',fetcher:fakeAuth,sessionActive:async(x,y)=>sessions.get(x)===y});
let count=0;const ck=(v,m)=>{assert.ok(v,m);count++};
async function main(){
 query("insert into professor_nexus.members values ("+[a,b,admin,blocked].map((x,i)=>esc(x)+","+esc(i===2?'admin':'student')+","+(i===3?'false':'true')).join("),(")+");insert into professor_nexus.rubrics values("+esc(s.rubricId)+",1,'{}',true);update professor_nexus.settings set accepting=true,budget_microusd=spent_microusd+100000",false);
 ck(query("select count(*) from pg_tables where schemaname='professor_nexus' and rowsecurity",false)==='6','RLS six tables');
 ck(query("select has_table_privilege('authenticated','professor_nexus.private_images','SELECT') or has_table_privilege('anon','professor_nexus.private_images','SELECT')",false)==='f','private image grants');
 ck(query("select has_function_privilege('authenticated','professor_nexus.image_read(uuid,uuid)','EXECUTE')",false)==='f','no client image RPC');
 const app=createServer({repo,verify,provider:f.provider(),simulation:true,legacyFixture:true});
 const bad=createServer({repo,verify,provider:f.provider({bad:true}),simulation:true,legacyFixture:true});
 const launch=async server=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));return 'http://127.0.0.1:'+server.address().port};
 const url=await launch(app),urlBad=await launch(bad);
 const payload=(i,theme='SIMULAÇÃO '+i)=>({requestKey:uid(1000+i),imageBase64:f.bytes.toString('base64'),theme});
 async function call(path,tk,data,origin=url){const r=await fetch(origin+path,{method:data?'POST':'GET',headers:{...(tk?{Authorization:'Bearer '+tk}:{}),...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});return {status:r.status,data:await r.json(),cache:r.headers.get('cache-control')}}
 try{
  ck((await call('/v1/history',null)).status===401,'anonymous unauthenticated');
  ck((await call('/v1/history',token(a,{is_anonymous:true}))).status===401,'anonymous token');
  ck((await call('/v1/history',token(a,{exp:1}))).status===401,'expired token');
  ck((await call('/v1/history',token(a).slice(0,-3)+'xxx')).status===401,'invalid signature');
  ck((await call('/v1/history',token(a,{session_id:uid(99)}))).status===401,'revoked session');
  ck((await call('/v1/history',token(blocked))).status===403,'disabled member');
  ck((await call('/v1/corrections',token(a),{...payload(1),actor:admin})).status===400,'actor injection rejected');
  ck((await call('/v1/corrections',token(a),{...payload(1),imageBase64:'AAAA'})).status===400,'invalid image');
  ck((await call('/v1/corrections',token(a),payload(1,'REAL'))).status===422,'nonfixture rejected');
  // Exercise image ownership during an in-flight transaction independently.
  const x=repo.reserve(a,uid(777),s.sha('storage-test'),s.rubricId,1,1);ck(repo.claim(a,x.job_id),'claim');
  ck(repo.put(a,x.job_id,f.bytes,'image/png'),'private insert');
  ck(repo.read(a,x.job_id).equals(f.bytes),'private bytes');
  ck(repo.read(b,x.job_id)===null,'cross-user read denied');
  ck(!repo.purge(b,x.job_id),'cross-user delete denied');
  ck(repo.purge(a,x.job_id),'own purge');repo.finish(a,x.job_id,'failed',0,null);
  const rejected=await call('/v1/corrections',token(a),payload(9),urlBad);ck(rejected.status===422,'auditor rejects duplicate');
  ck(query('select count(*) from professor_nexus.private_images')==='0','failed image purged');
  const r=await call('/v1/corrections',token(a),payload(1));ck(r.status===201,'full HTTP flow');ck(r.data.report.total===15.95&&r.data.report.simulation===true,'computed result');ck(r.cache==='no-store','private cache');ck(query('select count(*) from professor_nexus.private_images')==='0','success image purged');
  const replay=await call('/v1/corrections',token(a),payload(1));ck(replay.status===200&&replay.data.reused&&replay.data.jobId===r.data.jobId,'idempotent replay');
  ck((await call('/v1/corrections',token(a),payload(2))).status===201,'second student correction');
  ck((await call('/v1/corrections',token(a),payload(3))).status===201,'third student correction');
  ck((await call('/v1/corrections',token(a),payload(4))).status===429,'fourth blocked');
  const ha=await call('/v1/history',token(a));ck(ha.data.items.length===3&&ha.data.evolution.sample===3,'history/evolution');
  ck((await call('/v1/history',token(b))).data.items.length===0,'no cross history');
  for(let i=1;i<=4;i++)ck((await call('/v1/corrections',token(admin),payload(i))).status===201,'admin no quota '+i);
  ck((await call('/v1/history',token(admin))).data.items.length===4,'admin history');
  query('update professor_nexus.settings set accepting=false');
  ck((await call('/v1/corrections',token(b),payload(8))).status===503,'kill switch');
  ck(query("select coalesce(sum(actual_microusd),0) from professor_nexus.jobs where rubric_id="+esc(s.rubricId))==='0','zero simulated cost');
  ck(query('select count(*) from professor_nexus.private_images')==='0','no images left');
  ck((await call('/v1/history',token(a,{role:'service_role'}))).status===401,'service role token rejected');
  assert.throws(()=>createServer({repo,verify,provider:f.provider(),simulation:false}),/SIMULATION_ONLY/);count++;
  console.log('PN_E2E_PASS '+count+' checks: HTTP, simulated Auth, PostgreSQL, private bytes, audit, quota, history, zero provider cost');
 }finally{await Promise.all([new Promise(r=>app.close(r)),new Promise(r=>bad.close(r))])}
}
main().catch(e=>{console.error(e);process.exitCode=1});
