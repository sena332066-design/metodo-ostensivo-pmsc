// Acionamento direto do workflow. Sem token GitHub no cliente ou logs.
const ORIGIN="https://sena332066-design.github.io";
const GH="https://api.github.com/repos/sena332066-design/metodo-ostensivo-pmsc/actions/workflows/nexus-command.yml/dispatches";
const cors={"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store"};
const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});
const uuid=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
async function jsonFetch(url,headers,body,ms=4000){
 const r=await fetch(url,{method:body===undefined?"GET":"POST",headers,body:body===undefined?undefined:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(ms)});
 if(!r.ok)throw Error("request_failed");
 return r.json();
}
Deno.serve(async req=>{
 const origin=req.headers.get("origin");
 if(origin&&origin!==ORIGIN)return reply(403,{estado:"origem_negada"});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return reply(405,{estado:"metodo"});
 const jwt=req.headers.get("authorization")||"";
 if(!/^Bearer [A-Za-z0-9_.-]{50,16000}$/.test(jwt))return reply(401,{estado:"nao_autorizado"});
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anon||!service)return reply(503,{estado:"contingencia"});
 const userH={apikey:anon,Authorization:jwt,"Content-Type":"application/json"};
 try{
  const user=await jsonFetch(url+"/auth/v1/user",userH);
  if(!uuid(user.id)||await jsonFetch(url+"/rest/v1/rpc/mo_is_owner",userH,{})!==true)return reply(403,{estado:"nao_autorizado"});
 }catch{return reply(403,{estado:"nao_autorizado"})}
 let b;try{const raw=await req.text();if(raw.length>256)throw Error();b=JSON.parse(raw);if(!b||Object.keys(b).join(",")!=="id"||!uuid(b.id))throw Error()}catch{return reply(400,{estado:"solicitacao_invalida"})}
 const gh=Deno.env.get("NEXUS_GITHUB_DISPATCH_TOKEN");
 if(!gh)return reply(200,{estado:"credencial_pendente"});
 const adminH={apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"};
 let reservation;try{reservation=await jsonFetch(url+"/rest/v1/rpc/nexus_dispatch_reservar",adminH,{p_id:b.id})}catch{return reply(503,{estado:"contingencia"})}
 if(reservation.estado!=="reservado")return reply(200,{estado:reservation.estado});
 if(!uuid(reservation.ticket))return reply(503,{estado:"contingencia"});
 let outcome="incerto";
 try{
  const r=await fetch(GH,{method:"POST",headers:{Authorization:"Bearer "+gh,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","Content-Type":"application/json"},body:JSON.stringify({ref:"main"}),redirect:"error",signal:AbortSignal.timeout(6000)});
  outcome=r.ok?"aceito":(r.status>=500?"incerto":"falhou");
 }catch{}
 try{
  const x=await jsonFetch(url+"/rest/v1/rpc/nexus_dispatch_finalizar",adminH,{p_id:b.id,p_ticket:reservation.ticket,p_estado:outcome});
  if(x.registrado!==true)return reply(200,{estado:"incerto"});
 }catch{return reply(200,{estado:"incerto"})}
 return reply(200,{estado:outcome});
});