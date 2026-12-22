// Nexus Central de Comando - worker autenticado. Nenhuma credencial no GitHub.
const ISS="https://token.actions.githubusercontent.com";
const AUD="nexus-command-pemauuutnwqepxmdxrge";
const REPO="sena332066-design/metodo-ostensivo-pmsc";
const WORKFLOW=REPO+"/.github/workflows/nexus-command.yml@refs/heads/main";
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
  !["schedule","workflow_dispatch","push"].includes(claim.event_name)||claim.runner_environment!=="github-hosted"||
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
 try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>2200000){await reader.cancel();throw Error("limit")}chunks.push(value)}}
 finally{reader.releaseLock()}
 const data=new Uint8Array(total);let off=0;for(const c of chunks){data.set(c,off);off+=c.byteLength}
 return JSON.parse(td.decode(data));
}


// Separate endpoint, reuses strict workflow-scoped OIDC checks. No credential in browser.
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return reply(405,{error:"method"});
 try{await verify(req.headers.get("x-nexus-oidc")||"")}catch{return reply(401,{error:"unauthorized"})}
 let b;try{b=await bodyLimited(req)}catch{return reply(400,{error:"body_invalid"})}
 if(!b||Object.keys(b).sort().join(",")!=="detalhe,estado,eventos,fonte"||!["congresso-vet-1-2026","camara-propostas","camara-pl-1469-2020"].includes(b.fonte)||!["OK","FALHA"].includes(b.estado)||!Array.isArray(b.eventos)||b.eventos.length>100||typeof b.detalhe!=="string"||b.detalhe.length>300)return reply(400,{error:"schema"});
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!key)return reply(503,{error:"server_config"});
 try{
 const r=await fetch(url+"/rest/v1/rpc/nexus_legislativo_registrar",{method:"POST",headers:{"content-type":"application/json",apikey:key,Authorization:"Bearer "+key},body:JSON.stringify({p_fonte:b.fonte,p_estado:b.estado,p_eventos:b.eventos,p_detalhe:b.detalhe}),signal:AbortSignal.timeout(20000)});
 if(!r.ok)return reply(502,{error:"database_rejected"});
 return reply(200,await r.json());
 }catch{return reply(503,{error:"database_unavailable"})}
});