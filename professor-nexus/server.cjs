'use strict';
// No listener or provider credential on import. Candidate factory accepts trusted server-side dependencies.
const crypto=require('node:crypto'),http=require('node:http'),https=require('node:https'),scoring=require('./aocp.cjs'),core=require('./core.cjs');
const security=require('./security.cjs'),{normalizePng}=require('./png-safe.cjs');
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const fail=(status,code)=>Object.assign(Error(code),{status,code});
const publicCodes={ACCESS_DENIED:403,WEEKLY_LIMIT:429,BUDGET_LIMIT:429,ALREADY_INFLIGHT:409,IDEMPOTENCY_CONFLICT:409,PROVIDER_DISABLED:503,RUBRIC_UNAPPROVED:503};
function authSupabase({url,key,sessionActive,fetcher=fetch,allowLocalFixture=false}){
 const u=new URL(url);if((u.protocol!=='https:'&&!(allowLocalFixture===true&&u.origin==='http://127.0.0.1:54321'))||u.username||u.password||u.pathname!=='/'||u.search||u.hash||!key||typeof sessionActive!=='function')throw Error('AUTH_CONFIG');
 return async token=>{
  try{
   const parts=token.split('.');if(parts.length!==3)return null;
   const p=JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8'));
   if(p.role!=='authenticated'||p.is_anonymous!==false||p.aud!=='authenticated'||p.iss!==u.origin+'/auth/v1'||!uuid(p.sub)||!uuid(p.session_id)||!Number.isFinite(p.exp)||p.exp<=Date.now()/1000)return null;
   const r=await fetcher(u.origin+'/auth/v1/user',{method:'GET',redirect:'error',headers:{apikey:key,Authorization:'Bearer '+token},signal:AbortSignal.timeout(5000)});
   if(!r.ok)return null;const user=await r.json();
   if(user.id!==p.sub||user.is_anonymous!==false||!(await sessionActive(p.sub,p.session_id)))return null;
   return {id:user.id,sessionId:p.session_id};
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
 const w=b.readUInt32BE(16),h=b.readUInt32BE(20);if(Math.min(w,h)<300||w*h>25000000)throw fail(400,'INVALID_DIMENSIONS');try{normalizePng(b)}catch{throw fail(400,'INVALID_PNG')}return b;
}
function createServer({repo,verify,provider,simulation=false,legacyFixture=false,allowedOrigin=null,limits={},tls=null}){
 if(simulation!==true||provider?.mode!=='fixture-only'||typeof verify!=='function')throw Error('SIMULATION_ONLY');
 const ticketKey=crypto.randomBytes(32);
 const preAuth=security.limiter({limit:limits.preAuth??240,windowMs:60000}),perUser=security.limiter({limit:limits.perUser??90,windowMs:60000});
 const signature=(user,key,theme,hash,lines,expiry)=>crypto.createHmac('sha256',ticketKey).update(JSON.stringify([user.id,user.sessionId,key,theme,hash,lines,expiry])).digest('hex');
 async function prepare(user,key,theme,expiry=Date.now()+300000){
   if(!uuid(user.sessionId)||!uuid(key)||typeof theme!=='string'||!/^SIMULAÇÃO [A-Z0-9 ]{1,40}$/.test(theme))throw fail(400,'INVALID_REQUEST');
   const f=await provider.preview(theme);
   const bytes=image(f.bytes.toString('base64')),hash=scoring.sha(bytes);
   if(!provider.accepts(hash,theme))throw fail(422,'FIXTURE_ONLY');
   core.transcript({confirmed:true,lines:f.lines});
   return {bytes,hash,lines:f.lines,expiry,proof:signature(user,key,theme,hash,f.lines,expiry)};
 }
 const handler=async(req,res)=>{
  security.headers(res);
  const send=(s,obj)=>{res.statusCode=s;res.end(JSON.stringify(obj))};
  try{
   const expected=allowedOrigin||(tls?'https://':'http://')+req.headers.host;
   if(!security.originAllowed(req,expected))throw fail(403,'ORIGIN_DENIED');
   if(!preAuth(req.socket.remoteAddress||'unknown')){res.setHeader('Retry-After','60');throw fail(429,'RATE_LIMIT')}
   const m=/^Bearer ([A-Za-z0-9._-]{1,4096})$/.exec(req.headers.authorization||'');if(!m)throw fail(401,'AUTH_REQUIRED');
   const user=await verify(m[1]);if(!uuid(user?.id))throw fail(401,'AUTH_REQUIRED');
   const actor=user.id;if(!perUser(actor)){res.setHeader('Retry-After','60');throw fail(429,'RATE_LIMIT')}if(!await repo.enabled(actor))throw fail(403,'ACCESS_DENIED');
   if(!legacyFixture&&req.method==='GET'&&req.url==='/v1/native/session'){
    const quota=await repo.quota(actor);return send(200,{simulation:true,quota});
   }
   if(!legacyFixture&&req.method==='POST'&&req.url==='/v1/native/prepare'){
    const b=await body(req,4096);if(!exactKeys(b,['requestKey','theme']))throw fail(400,'INVALID_REQUEST');
    const p=await prepare(user,b.requestKey,b.theme);
    return send(200,{simulation:true,lines:p.lines,expiry:p.expiry,proof:p.proof,imageBase64:p.bytes.toString('base64'),notice:'Transcrição sintética pré-definida. Não é OCR.'});
   }
   if(!legacyFixture&&req.method==='DELETE'&&/^\/v1\/history\/[0-9a-f-]{36}$/i.test(req.url)){
    const id=req.url.split('/').at(-1);if(!uuid(id)||!await repo.erase(actor,id))throw fail(404,'NOT_FOUND');
    return send(200,{simulation:true,erased:true});
   }
   if(req.method==='GET'&&req.url==='/v1/history'){const items=await repo.history(actor);return send(200,{simulation:true,items,evolution:scoring.evolution(items.map(x=>x.report))})}
   if(req.method!=='POST'||req.url!=='/v1/corrections')throw fail(404,'NOT_FOUND');
   const b=await body(req,legacyFixture?15000000:4096);let bytes,hash,confirmedLines=null;
   if(legacyFixture){
    if(!exactKeys(b,['requestKey','imageBase64','theme'])||!uuid(b.requestKey)||typeof b.theme!=='string'||!b.theme.trim()||b.theme.length>300)throw fail(400,'INVALID_REQUEST');
    bytes=image(b.imageBase64);hash=scoring.sha(bytes);
   }else{
    if(!exactKeys(b,['requestKey','theme','expiry','proof','confirmed'])||b.confirmed!==true||!Number.isSafeInteger(b.expiry)||b.expiry<Date.now()||b.expiry>Date.now()+300000||typeof b.proof!=='string'||!/^([a-f0-9]{64})$/.test(b.proof))throw fail(400,'CONFIRMATION_REQUIRED');
    const p=await prepare(user,b.requestKey,b.theme,b.expiry);
    if(!crypto.timingSafeEqual(Buffer.from(b.proof,'hex'),Buffer.from(p.proof,'hex')))throw fail(400,'CONFIRMATION_INVALID');
    bytes=p.bytes;hash=p.hash;confirmedLines=p.lines;
   }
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
    if(confirmedLines&&JSON.stringify(confirmedLines)!==JSON.stringify(transcript.lines))throw Error('TRANSCRIPT_CHANGED');
    const report=scoring.audit(transcript,proposal);
    if(!await repo.purge(actor,id))throw Error('PURGE_FAILED');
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
 };
 const options={requestTimeout:15000,headersTimeout:10000,maxHeaderSize:8192};
 if(tls){if(!Buffer.isBuffer(tls.key)||!Buffer.isBuffer(tls.cert)||legacyFixture)throw Error('TLS_CONFIG');return https.createServer({...options,key:tls.key,cert:tls.cert,minVersion:'TLSv1.2',handshakeTimeout:5000},handler)}
 return http.createServer(options,handler);
}
module.exports={createServer,authSupabase};
