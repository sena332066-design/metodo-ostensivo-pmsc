'use strict';
// No listener or provider credential on import. Candidate factory accepts trusted server-side dependencies.
const http=require('node:http'),scoring=require('./aocp.cjs'),core=require('./core.cjs');
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const fail=(status,code)=>Object.assign(Error(code),{status,code});
const publicCodes={ACCESS_DENIED:403,WEEKLY_LIMIT:429,BUDGET_LIMIT:429,ALREADY_INFLIGHT:409,IDEMPOTENCY_CONFLICT:409,PROVIDER_DISABLED:503,RUBRIC_UNAPPROVED:503};
function authSupabase({url,key,sessionActive,fetcher=fetch}){
 const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash||!key||typeof sessionActive!=='function')throw Error('AUTH_CONFIG');
 return async token=>{
  try{
   const parts=token.split('.');if(parts.length!==3)return null;
   const p=JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8'));
   if(p.role!=='authenticated'||p.is_anonymous!==false||p.aud!=='authenticated'||p.iss!==u.origin+'/auth/v1'||!uuid(p.sub)||!uuid(p.session_id)||!Number.isFinite(p.exp)||p.exp<=Date.now()/1000)return null;
   const r=await fetcher(u.origin+'/auth/v1/user',{method:'GET',redirect:'error',headers:{apikey:key,Authorization:'Bearer '+token},signal:AbortSignal.timeout(5000)});
   if(!r.ok)return null;const user=await r.json();
   if(user.id!==p.sub||user.is_anonymous!==false||!(await sessionActive(p.sub,p.session_id)))return null;
   return {id:user.id};
  }catch{return null}
 };
}
async function body(req,max=15000000){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw fail(415,'JSON_REQUIRED');
 const chunks=[];let n=0;for await(const c of req){n+=c.length;if(n>max)throw fail(413,'PAYLOAD_TOO_LARGE');chunks.push(c)}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw fail(400,'INVALID_JSON')}
}
function exactKeys(x,keys){return x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k))}
function image(x){
 if(typeof x!=='string'||x.length>13981016||!(/^[A-Za-z0-9+/]+={0,2}$/.test(x))||x.length%4)throw fail(400,'INVALID_IMAGE');
 const b=Buffer.from(x,'base64');if(b.toString('base64')!==x||b.length>10485760||b.length<33||!b.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))||b.toString('ascii',12,16)!=='IHDR')throw fail(400,'INVALID_PNG');
 const w=b.readUInt32BE(16),h=b.readUInt32BE(20);if(Math.min(w,h)<300||w*h>25000000)throw fail(400,'INVALID_DIMENSIONS');return b;
}
function createServer({repo,verify,provider,simulation=false}){
 if(simulation!==true||provider?.mode!=='fixture-only'||typeof verify!=='function')throw Error('SIMULATION_ONLY');
 return http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('X-Content-Type-Options','nosniff');
  const send=(s,obj)=>{res.statusCode=s;res.end(JSON.stringify(obj))};
  try{
   const m=/^Bearer ([A-Za-z0-9._-]{1,4096})$/.exec(req.headers.authorization||'');if(!m)throw fail(401,'AUTH_REQUIRED');
   const user=await verify(m[1]);if(!uuid(user?.id))throw fail(401,'AUTH_REQUIRED');
   const actor=user.id;if(!await repo.enabled(actor))throw fail(403,'ACCESS_DENIED');
   if(req.method==='GET'&&req.url==='/v1/history'){const items=await repo.history(actor);return send(200,{simulation:true,items,evolution:scoring.evolution(items.map(x=>x.report))})}
   if(req.method!=='POST'||req.url!=='/v1/corrections')throw fail(404,'NOT_FOUND');
   const b=await body(req);if(!exactKeys(b,['requestKey','imageBase64','theme'])||!uuid(b.requestKey)||typeof b.theme!=='string'||!b.theme.trim()||b.theme.length>300)throw fail(400,'INVALID_REQUEST');
   const bytes=image(b.imageBase64),hash=scoring.sha(bytes);
   // Only allow exact, server-owned synthetic fixture. No student text or image enters this candidate.
   if(!provider.accepts(hash,b.theme))throw fail(422,'FIXTURE_ONLY');
   const fp=core.fingerprint({imageSha:hash,rubricId:scoring.rubricId,rubricVersion:scoring.version,theme:b.theme});
   const job=await repo.reserve(actor,b.requestKey,fp,scoring.rubricId,scoring.version,1);
   if(job.reused)return send(200,{simulation:true,jobId:job.job_id,state:job.state,reused:true});
   const id=job.job_id;let claimed=false;
   try{
    if(!await repo.claim(actor,id)){await repo.finish(actor,id,'cancelled',0,null);throw fail(409,'CLAIM_FAILED')}
    claimed=true;
    if(!await repo.put(actor,id,bytes,'image/png'))throw Error('STORE_FAILED');
    const stored=await repo.read(actor,id);if(!stored||scoring.sha(stored)!==hash)throw Error('STORE_INTEGRITY');
    const ctx=scoring.context(),{transcript,proposal}=await provider.evaluate(stored,ctx,b.theme);
    const report=scoring.audit(transcript,proposal);
    await repo.purge(actor,id);
    await repo.finish(actor,id,'completed',0,report);
    return send(201,{simulation:true,jobId:id,report});
   }catch(e){
    // No automatic retry. Fixture provider incurs no cost. Purge even on failure; if DB unavailable, reconciliation required.
    try{await repo.purge(actor,id);if(claimed)await repo.finish(actor,id,'failed',0,null)}catch{try{await repo.finish(actor,id,'reconcile',null,null)}catch{}}
    throw e.status?e:fail(422,'SIMULATION_REJECTED');
   }
  }catch(e){
   const code=e.code||e.message;const s=e.status||publicCodes[code]||500;
   if(!res.writableEnded)send(s,{error:s===500?'INTERNAL_ERROR':e.status||publicCodes[code]?code:'INTERNAL_ERROR'});
  }
 });
}
module.exports={createServer,authSupabase};
