// R82 candidate: exact production workflow identity; not deployed until macro approval.
const ISS="https://token.actions.githubusercontent.com";
const AUD="nexus-integral-r82-pemauuutnwqepxmdxrge";
const REPO="sena332066-design/metodo-ostensivo-pmsc";
const WORKFLOW=REPO+"/.github/workflows/nexus-integral-memory.yml@refs/heads/main";
const te=new TextEncoder(),td=new TextDecoder("utf-8",{fatal:true});
const reply=(status:number,data:Record<string,unknown>)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json","cache-control":"no-store"}});
function b64(s:string):Uint8Array {
 if(!/^[A-Za-z0-9_-]+$/.test(s))throw Error("base64");
 return Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
}
async function verify(raw:string){
 if(!raw||raw.length>16000)throw Error("token");
 const parts=raw.split(".");if(parts.length!==3)throw Error("token");
 const [h,p,s]=parts,head=JSON.parse(td.decode(b64(h))),claim=JSON.parse(td.decode(b64(p)));
 const now=Math.floor(Date.now()/1000);
 if(head.alg!=="RS256"||typeof head.kid!=="string"||claim.iss!==ISS||claim.aud!==AUD||
  claim.repository!==REPO||claim.repository_id!=="1496364434"||claim.repository_owner_id!=="364361844"||
  claim.ref!=="refs/heads/main"||claim.workflow_ref!==WORKFLOW||
  (claim.job_workflow_ref&&claim.job_workflow_ref!==WORKFLOW)||
  !["workflow_dispatch","push","schedule"].includes(claim.event_name)||claim.runner_environment!=="github-hosted"||
  !Number.isInteger(claim.exp)||!Number.isInteger(claim.iat)||!Number.isInteger(claim.nbf)||
  claim.exp<=now||claim.iat>now+30||claim.nbf>now+30||now-claim.iat>600||claim.exp-claim.iat>600||
  !/^\d{1,20}$/.test(claim.run_id)||!/^\d{1,6}$/.test(claim.run_attempt))throw Error("claims");
 const res=await fetch(ISS+"/.well-known/jwks",{redirect:"error",signal:AbortSignal.timeout(8000)});
 if(!res.ok)throw Error("jwks");
 const jwks=await res.json();
 const key=jwks.keys?.find((k:JsonWebKey & {kid?:string})=>k.kid===head.kid&&k.kty==="RSA"&&(!k.alg||k.alg==="RS256")&&(!k.use||k.use==="sig"));
 if(!key)throw Error("key");
 const publicKey=await crypto.subtle.importKey("jwk",key,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
 if(!await crypto.subtle.verify("RSASSA-PKCS1-v1_5",publicKey,b64(s),te.encode(h+"."+p)))throw Error("signature");
 return claim;
}
async function bodyLimited(req:Request){
 if(!req.body)throw Error("body");
 const reader=req.body.getReader();let total=0;const chunks:Uint8Array[]=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>4000000){await reader.cancel();throw Error("limit")}chunks.push(value)}}
 finally{reader.releaseLock()}
 const data=new Uint8Array(total);let off=0;for(const c of chunks){data.set(c,off);off+=c.byteLength}
 return JSON.parse(td.decode(data));
}


const SOURCES=new Set(["DC-02","N82-LCP","N82-BOPM","N82-STJ-SUMULAS"]);
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return reply(405,{error:"method"});
 let claim;try{claim=await verify(req.headers.get("x-nexus-oidc")||"")}catch{return reply(401,{error:"unauthorized"})}
 let b;try{b=await bodyLimited(req)}catch{return reply(400,{error:"body_invalid"})}
 if(!b||Array.isArray(b)||Object.keys(b).sort().join(",")!=="captured_at,error,hash,payload,source"||!SOURCES.has(b.source)||typeof b.captured_at!=="string"||!Number.isFinite(Date.parse(b.captured_at))||Date.parse(b.captured_at)>Date.now()+300000)return reply(400,{error:"schema"});
 const errors=["COLETA_FALHOU","CAPTURAS_DIVERGENTES","VALIDACAO_FALHOU"];
 if(b.error!==null){
  if(!errors.includes(b.error)||b.hash!==null||b.payload!==null)return reply(400,{error:"schema"});
 }else{
  if(typeof b.payload!=="string"||te.encode(b.payload).byteLength>1900000||typeof b.hash!=="string"||!/^[0-9a-f]{64}$/.test(b.hash))return reply(400,{error:"schema"});
  const computed=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",te.encode(b.payload))),v=>v.toString(16).padStart(2,"0")).join("");
  if(computed!==b.hash)return reply(400,{error:"hash"});
 }
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!key)return reply(503,{error:"server_config"});
 try{
  const r=await fetch(url+"/rest/v1/rpc/nexus_r82_record",{method:"POST",headers:{"content-type":"application/json",apikey:key,Authorization:"Bearer "+key},body:JSON.stringify({p_source:b.source,p_run:claim.run_id+"-"+claim.run_attempt,p_at:b.captured_at,p_payload:b.payload,p_hash:b.hash,p_error:b.error}),signal:AbortSignal.timeout(30000)});
  if(!r.ok)return reply(502,{error:"database_rejected"});
  return reply(200,await r.json());
 }catch{return reply(503,{error:"database_unavailable"})}
});
