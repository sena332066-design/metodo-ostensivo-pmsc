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

const idOK=(x:unknown)=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return reply(405,{error:"method"});
 let c;try{c=await verify(req.headers.get("x-nexus-oidc")||"")}catch{return reply(401,{error:"unauthorized"})}
 let b;try{b=await bodyLimited(req)}catch{return reply(400,{error:"body_invalid"})}
 if(!b||typeof b!=="object"||Array.isArray(b))return reply(400,{error:"schema"});
 let name:string,args:Record<string,unknown>={p_run:c.run_id,p_tentativa:c.run_attempt};
 const keys=Object.keys(b).sort().join(",");
 if(b.action==="claim"&&keys==="action"){name="nexus_assumir_varredura";}
 else if(b.action==="finish"&&keys==="action,id"&&idOK(b.id)){name="nexus_concluir_varredura";args.p_id=b.id;}
 else if(b.action==="record"&&keys==="action,bruto,cod,coletado,documento,erro,fonte,id"&&idOK(b.id)&&typeof b.cod==="string"&&/^[A-Z]{2}-\d{2}$/.test(b.cod)&&typeof b.fonte==="string"&&b.fonte.length<1000&&typeof b.coletado==="string"){
  const when=Date.parse(b.coletado);
  if(!Number.isFinite(when)||when/1000<c.iat-600||when/1000>c.iat+60||when>Date.now()+30000)return reply(400,{error:"timestamp"});
  if(b.documento===null){if(b.bruto!==null||!["COLETA_FALHOU","CAPTURAS_DIVERGENTES"].includes(b.erro))return reply(400,{error:"failure_schema"});}
  else if(typeof b.documento!=="string"||te.encode(b.documento).byteLength>1900000||typeof b.bruto!=="string"||!/^[a-f0-9]{64}$/.test(b.bruto)||b.erro!==null)return reply(400,{error:"capture_schema"});
  name="nexus_registrar_varredura";Object.assign(args,{p_id:b.id,p_cod:b.cod,p_coletado:b.coletado,p_fonte:b.fonte,p_bruto:b.bruto,p_documento:b.documento,p_erro:b.erro});
 }else return reply(400,{error:"schema"});
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!key)return reply(503,{error:"server_config"});
 try{
  const r=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",headers:{"content-type":"application/json",apikey:key,Authorization:"Bearer "+key},body:JSON.stringify(args),signal:AbortSignal.timeout(25000)});
  if(!r.ok){const e=await r.json().catch(()=>({}));return reply(502,{error:"database_rejected",code:typeof e.code==="string"?e.code:"unknown"})}
  return reply(200,await r.json());
 }catch{return reply(503,{error:"database_unavailable"})}
});