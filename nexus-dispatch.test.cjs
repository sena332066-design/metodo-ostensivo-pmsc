const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('nexus-sentinel/dispatch-edge.js','utf8');
const id='12345678-1234-1234-1234-123456789abc',ticket='87654321-1234-1234-1234-123456789abc';
async function test(mode){
 let handler,posts=0,finalized=null;
 const env={SUPABASE_URL:'https://example.test',SUPABASE_ANON_KEY:'anon',SUPABASE_SERVICE_ROLE_KEY:'service',NEXUS_GITHUB_DISPATCH_TOKEN:mode==='missing'?undefined:'server-only'};
 const fetch=async(u,o)=>{
 if(u.endsWith('/auth/v1/user'))return Response.json({id});
 if(u.endsWith('/mo_is_owner'))return Response.json(mode!=='denied');
 if(u.endsWith('/nexus_dispatch_reservar'))return Response.json(mode==='repeat'?{estado:'ja_aceito'}:{estado:'reservado',ticket});
 if(u.endsWith('/nexus_dispatch_finalizar')){finalized=JSON.parse(o.body).p_estado;return Response.json({registrado:true})}
 if(u.startsWith('https://api.github.com/')){posts++;assert.equal(o.headers.Authorization,'Bearer server-only');assert.deepEqual(JSON.parse(o.body),{ref:'main'});if(mode==='timeout')throw Error('timeout');return new Response(null,{status:mode==='failed'?403:204})}
 throw Error('unexpected');
 };
 vm.runInNewContext(source,{Deno:{env:{get:k=>env[k]},serve:f=>handler=f},fetch,Response,AbortSignal});
 const req=new Request('https://example.test',{method:'POST',headers:{authorization:'Bearer '+'a'.repeat(100),origin:mode==='bad_origin'?'https://other.test':'https://sena332066-design.github.io'},body:JSON.stringify({id})});
 const r=await handler(req);return {status:r.status,body:await r.json(),posts,finalized};
}
(async()=>{for(const [mode,state,posts] of [['missing','credencial_pendente',0],['denied','nao_autorizado',0],['repeat','ja_aceito',0],['ok','aceito',1],['failed','falhou',1],['timeout','incerto',1],['bad_origin','origem_negada',0]]){const x=await test(mode);assert.equal(x.body.estado,state,mode);assert.equal(x.posts,posts,mode);if(posts)assert.equal(x.finalized,state)}console.log('DISPATCH_PASS: 7 cenários');})().catch(e=>{console.error(e);process.exitCode=1});
