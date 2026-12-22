// Nexus Sentinel 1.0 - ponte consolidada. Nenhuma credencial no GitHub.
const ISS="https://token.actions.githubusercontent.com";
const AUD="nexus-sentinel-v1-pemauuutnwqepxmdxrge";
const REPO="sena332066-design/metodo-ostensivo-pmsc";
const WORKFLOW=REPO+"/.github/workflows/nexus-v1.yml@refs/heads/main";
const SOURCES: Record<string,string>={"DC-01":"https://www2.camara.leg.br/legin/fed/consti/1988/constituicao-1988-5-outubro-1988-322142-normaatualizada-pl.html","DC-02":"https://leis.alesc.sc.gov.br/anexo-documento/101","DP-01":"https://www2.camara.leg.br/legin/fed/declei/1940-1949/decreto-lei-2848-7-dezembro-1940-412868-normaatualizada-pe.html","DP-02":"https://www2.camara.leg.br/legin/fed/lei/1998/lei-9605-12-fevereiro-1998-365397-normaatualizada-pl.html","IN-01":"https://www2.camara.leg.br/legin/fed/lei/2018/lei-13709-14-agosto-2018-787077-normaatualizada-pl.html","LE-01":"https://www2.camara.leg.br/legin/fed/lei/2006/lei-11343-23-agosto-2006-545399-normaatualizada-pl.html","LE-02":"https://www2.camara.leg.br/legin/fed/lei/2006/lei-11340-7-agosto-2006-545133-normaatualizada-pl.html","LE-03":"https://www2.camara.leg.br/legin/fed/lei/2003/lei-10826-22-dezembro-2003-490580-normaatualizada-pl.html","LE-04":"https://www2.camara.leg.br/legin/fed/lei/2019/lei-13869-5-setembro-2019-789094-normaatualizada-pl.html","LE-05":"https://www2.camara.leg.br/legin/fed/lei/1990/lei-8072-25-julho-1990-372192-normaatualizada-pl.html","LE-06":"https://www2.camara.leg.br/legin/fed/lei/1997/lei-9455-7-abril-1997-349431-normaatualizada-pl.html","LE-07":"https://www2.camara.leg.br/legin/fed/lei/2013/lei-12850-2-agosto-2013-776714-normaatualizada-pl.html","LE-08":"https://www2.camara.leg.br/legin/fed/lei/2003/lei-10741-1-outubro-2003-497511-normaatualizada-pl.html","LE-09":"https://www2.camara.leg.br/legin/fed/lei/1990/lei-8069-13-julho-1990-372211-normaatualizada-pl.html","LE-10":"https://www2.camara.leg.br/legin/fed/lei/2009/lei-12037-1-outubro-2009-591435-normaatualizada-pl.html","LE-11":"https://www2.camara.leg.br/legin/fed/lei/1989/lei-7716-5-janeiro-1989-356354-normaatualizada-pl.html","LI-02":"https://www.pm.sc.gov.br/bopm/download?id=908","PM-01":"https://www2.camara.leg.br/legin/fed/declei/1960-1969/decreto-lei-1001-21-outubro-1969-376258-normaatualizada-pe.html","PP-01":"https://www2.camara.leg.br/legin/fed/declei/1940-1949/decreto-lei-3689-3-outubro-1941-322206-normaatualizada-pe.html","PP-02":"https://www2.camara.leg.br/legin/fed/lei/1995/lei-9099-26-setembro-1995-348608-normaatualizada-pl.html","PP-03":"https://www2.camara.leg.br/legin/fed/lei/1996/lei-9296-24-julho-1996-349049-normaatualizada-pl.html","PP-04":"https://www2.camara.leg.br/legin/fed/lei/1989/lei-7960-21-dezembro-1989-365581-normaatualizada-pl.html","TR-01":"https://www2.camara.leg.br/legin/fed/lei/1997/lei-9503-23-setembro-1997-372348-normaatualizada-pl.html"};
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
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return reply(405,{error:"method"});
 let c;try{c=await verify(req.headers.get("x-nexus-oidc")||"")}catch{return reply(401,{error:"unauthorized"})}
 let b;try{b=await bodyLimited(req)}catch{return reply(400,{error:"body_invalid"})}
 if(!b||typeof b!=="object"||Array.isArray(b)||Object.keys(b).sort().join(",")!=="bruto,cod,coletado,documento,erro,fonte"||typeof b.cod!=="string"||!Object.hasOwn(SOURCES,b.cod)||b.fonte!==SOURCES[b.cod]||typeof b.coletado!=="string")return reply(400,{error:"schema"});
 const when=Date.parse(b.coletado);
 if(!Number.isFinite(when)||when/1000<c.iat-600||when/1000>c.iat+60||when>Date.now()+30000)return reply(400,{error:"timestamp"});
 if(b.documento===null){
  if(b.bruto!==null||typeof b.erro!=="string"||!["COLETA_FALHOU","CAPTURAS_DIVERGENTES"].includes(b.erro))return reply(400,{error:"failure_schema"});
 }else if(typeof b.documento!=="string"||te.encode(b.documento).byteLength>1900000||typeof b.bruto!=="string"||!/^[a-f0-9]{64}$/.test(b.bruto)||b.erro!==null)return reply(400,{error:"capture_schema"});
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!key)return reply(503,{error:"server_config"});
 try{
  const r=await fetch(url+"/rest/v1/rpc/nexus_registrar_v1",{method:"POST",headers:{"content-type":"application/json",apikey:key,Authorization:"Bearer "+key},body:JSON.stringify({p_cod:b.cod,p_chave:"NX1-"+b.cod+"-AUTO-"+c.run_id+"-"+c.run_attempt,p_coletado:b.coletado,p_fonte:b.fonte,p_bruto:b.bruto,p_documento:b.documento,p_erro:b.erro}),signal:AbortSignal.timeout(20000)});
  if(!r.ok){const err=await r.json().catch(()=>({}));return reply(502,{error:"database_rejected",code:typeof err.code==="string"?err.code:"unknown"})}
  const v=await r.json();return reply(200,{estado:v.estado,reenvio:v.reenvio,hash:v.hash,alerta:v.alerta??false});
 }catch{return reply(503,{error:"database_unavailable"})}
});
