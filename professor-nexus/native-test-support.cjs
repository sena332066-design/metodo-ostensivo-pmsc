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

repo.quota=x=>JSON.parse(query('select row_to_json(t) from '+qf('quota',[esc(x)])+' t'));
repo.erase=(x,id)=>one('erase_report',[esc(x),esc(id)])==='t';
repo.recover=()=>Number(one('recover_simulation',[]));
function seed(){query("insert into professor_nexus.members values ("+[a,b,admin,blocked].map((x,i)=>esc(x)+","+esc(i===2?'admin':'student')+","+(i===3?'false':'true')).join("),(")+");insert into professor_nexus.rubrics values("+esc(s.rubricId)+",1,'{}',true);update professor_nexus.settings set accepting=true,budget_microusd=spent_microusd+100000",false)}
module.exports={repo,query,esc,uid,a,b,admin,blocked,token,verify,sessions,seed};
