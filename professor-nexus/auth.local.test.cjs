'use strict';
// Only disposable Supabase CLI; refuse any other database/API.
const a=require('node:assert/strict'),{execFileSync}=require('node:child_process'),crypto=require('node:crypto'),{authSupabase,createServer}=require('./server.cjs'),f=require('./fixture.cjs'),s=require('./aocp.cjs');
if(process.env.PGHOST!=='127.0.0.1'||process.env.PGPORT!=='54322'||process.env.PGDATABASE!=='postgres')throw Error('LOCAL_ONLY');
const origin='http://127.0.0.1:54321',key=process.env.PN_ANON_KEY,service=process.env.PN_SERVICE_KEY;
if(!key||!service)throw Error('MISSING_LOCAL_KEYS');
const esc=x=>"'"+String(x).replaceAll("'","''")+"'";
const q=(sql,role=false)=>execFileSync('psql',['-X','-Atq','-v','ON_ERROR_STOP=1','-c',(role?'set role service_role;':'')+sql],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const one=(name,args)=>q('select professor_nexus.'+name+'('+args.join(',')+')',true);
const repo={
 enabled:x=>q('select exists(select 1 from professor_nexus.members where enabled and actor='+esc(x)+')',true)==='t',
 quota:x=>JSON.parse(q('select row_to_json(t) from professor_nexus.quota('+esc(x)+') t',true)),
 history:x=>JSON.parse(q("select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from professor_nexus.history("+esc(x)+") t",true)),
 reserve:(x,k,fp,r,v,cap)=>JSON.parse(q('select row_to_json(t) from professor_nexus.reserve('+[esc(x),esc(k),esc(fp),esc(r),v,cap].join(',')+') t',true)),
 claim:(x,id)=>one('claim',[esc(x),esc(id)])==='t',
 put:(x,id,b,m)=>one('image_put',[esc(x),esc(id),"decode("+esc(b.toString('base64'))+",'base64')",esc(m)])==='t',
 read:(x,id)=>{const v=q("select encode(body,'hex') from professor_nexus.image_read("+esc(x)+','+esc(id)+')',true);return v?Buffer.from(v,'hex'):null},
 purge:(x,id)=>one('image_purge',[esc(x),esc(id)])==='t',
 finish:(x,id,st,cost,r)=>one('finish',[esc(x),esc(id),esc(st),cost===null?'null':cost,r===null?'null':esc(JSON.stringify(r))+'::jsonb']),
 erase:(x,id)=>one('erase_report',[esc(x),esc(id)])==='t'
};
let n=0;const ck=(v,m)=>{a.ok(v,m);n++};
async function auth(path,body,token=service,method='POST'){const r=await fetch(origin+'/auth/v1/'+path,{method,headers:{apikey:token===service?service:key,Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});let data;try{data=await r.json()}catch{data=null}if(!r.ok)throw Error('AUTH_HTTP '+path+' '+r.status+' '+(data?.error_code||''));return data}
async function user(i){const email='pn-'+i+'@example.test',password=crypto.randomBytes(24).toString('hex');const u=await auth('admin/users',{email,password,email_confirm:true,user_metadata:{role:'admin'}});const t=await auth('token?grant_type=password',{email,password},key);return {id:u.id,token:t.access_token,refresh:t.refresh_token}}
const sessionActive=async(x,id)=>q('select exists(select 1 from auth.sessions where user_id='+esc(x)+' and id='+esc(id)+' and (not_after is null or not_after>now()))')==='t';
(async()=>{
const x=await user(1),y=await user(2),admin=await user(3),unlisted=await user(4);
q("insert into professor_nexus.members values ("+esc(x.id)+",'student',true),("+esc(y.id)+",'student',true),("+esc(admin.id)+",'admin',true);insert into professor_nexus.rubrics values("+esc(s.rubricId)+",1,'{}',true);update professor_nexus.settings set accepting=true,budget_microusd=100000");
const verify=authSupabase({url:origin+'/',key,sessionActive,allowLocalFixture:true});
ck((await verify(x.token))?.id===x.id,'real Auth user');
ck(await verify(x.token.slice(0,-8)+'xxxxxxxx')===null,'bad signature');
ck(await verify(key)===null,'anon key not session');
ck(await verify(service)===null,'service not session');
const fs=require('node:fs'),https=require('node:https'),{startPrivate}=require('./private-tls.cjs');
const dir=process.env.PN_TLS_DIR;if(!dir)throw Error('TLS_REQUIRED');
const ca=fs.readFileSync(dir+'/ca.crt'),host=await startPrivate({repo,verify,key:fs.readFileSync(dir+'/server.key'),cert:fs.readFileSync(dir+'/server.crt')});const endpoint=host.origin;
async function call(t,path,body,method=body?'POST':'GET'){return new Promise((resolve,reject)=>{const q=https.request(endpoint+path,{ca,method,headers:{...(t?{Authorization:'Bearer '+t}:{}),...(body?{'Content-Type':'application/json'}:{})}},r=>{let data='';r.on('data',b=>data+=b);r.on('end',()=>{try{resolve({status:r.statusCode,data:JSON.parse(data)})}catch(e){reject(e)}})});q.on('error',reject);q.end(body?JSON.stringify(body):undefined)})}
try{
ck((await call(null,'/v1/native/session')).status===401,'no token');
ck((await call(unlisted.token,'/v1/native/session')).status===403,'unlisted');
ck((await call(x.token,'/v1/native/session')).data.quota.role==='student','metadata cannot elevate');
ck((await call(admin.token,'/v1/native/session')).data.quota.limit_week===null,'admin');
const p={requestKey:crypto.randomUUID(),theme:'SIMULAÇÃO A'};
const prep=await call(x.token,'/v1/native/prepare',p);ck(prep.status===200,'prepare');
const b={...p,proof:prep.data.proof,expiry:prep.data.expiry,confirmed:true};
ck((await call(y.token,'/v1/corrections',b)).status===400,'ticket ownership');
const result=await call(x.token,'/v1/corrections',b);ck(result.status===201&&result.data.report.total===15.95,'real Auth correction');
ck((await call(y.token,'/v1/history')).data.items.length===0,'other history');
ck((await call(y.token,'/v1/history/'+result.data.jobId,null,'DELETE')).status===404,'other delete');
ck((await call(x.token,'/v1/native/session')).data.quota.used===1,'quota');
ck(q("select count(*) from professor_nexus.private_images")==='0','purged image');
// Expire content without deleting accounting; then expire metadata, retaining fresh record.
q("update professor_nexus.jobs set created_at=now()-interval '91 days' where id="+esc(result.data.jobId));
let rr=JSON.parse(q('select row_to_json(t) from professor_nexus.retention_simulation() t',true));ck(rr.redacted===1&&rr.purged===0,'90-day redaction');
ck(repo.history(x.id).length===0&&repo.quota(x.id).used===1,'quota retained');
q("update professor_nexus.jobs set created_at=now()-interval '181 days',week_start=current_date-190 where id="+esc(result.data.jobId));
rr=JSON.parse(q('select row_to_json(t) from professor_nexus.retention_simulation() t',true));ck(rr.purged===1,'180-day purge');
ck(q('select count(*) from professor_nexus.jobs where actor='+esc(x.id))==='0','metadata removed');
const job=repo.reserve(y.id,crypto.randomUUID(),s.sha('erase-pending'),s.rubricId,1,1);
let rejected=false;try{one('erase_simulation_member',[esc(y.id)])}catch(e){rejected=String(e.stderr).includes('ERASURE_RECONCILIATION_REQUIRED')}ck(rejected,'pending blocks erasure');
repo.finish(y.id,job.job_id,'cancelled',0,null);
ck(one('erase_simulation_member',[esc(y.id)])==='t','module erasure');
ck(q('select count(*) from professor_nexus.jobs where actor='+esc(y.id))==='0','erased jobs');
ck((await call(y.token,'/v1/history')).status===403,'erased member denied');
ck(q('select count(*) from auth.users where id='+esc(y.id))==='1','global Auth preserved');
ck(q("select has_function_privilege('authenticated','professor_nexus.erase_simulation_member(uuid)','EXECUTE')")==='f','private operator');
await auth('logout?scope=local',null,x.token);
ck(await verify(x.token)===null,'real logout revoked session');
ck((await call(x.token,'/v1/history')).status===401,'revoked endpoint');
ck(q("select count(*) from professor_nexus.private_images")==='0','no residual image');
ck(q("select spent_microusd from professor_nexus.settings")==='0','no cost');
console.log('PN_SUPABASE_REAL_PASS '+n+' checks: local Supabase Auth, genuine sessions, module authorization, correction, retention, erasure, revocation, zero cost');
}finally{await host.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
