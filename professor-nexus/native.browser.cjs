'use strict';
const {chromium}=require('playwright-core'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict'),path=require('node:path');
const {createServer}=require('./server.cjs'),f=require('./fixture.cjs'),s=require('./aocp.cjs'),{repo,query,esc,uid,a,b,admin,token,verify,sessions,seed}=require('./native-test-support.cjs');
const root=process.cwd(),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.mp4':'video/mp4','.svg':'image/svg+xml'};
let n=0;const ck=(v,m)=>{assert.ok(v,m);n++};
(async()=>{
seed();const app=createServer({repo,verify,provider:f.provider(),simulation:true});
const handler=app.listeners('request')[0];app.removeListener('request',handler);app.on('request',(q,r)=>{
 if(q.url.startsWith('/v1/'))return handler(q,r);
 const p=path.resolve(root,'.'+new URL(q.url,'http://localhost').pathname);if(!p.startsWith(root+path.sep)||!mime[path.extname(p)]||!fs.existsSync(p)||!fs.statSync(p).isFile()){r.writeHead(404);return r.end()}
 r.setHeader('Content-Type',mime[path.extname(p)]);r.end(fs.readFileSync(p));
});
await new Promise(r=>app.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+app.address().port;
let browser;
async function call(actor,route,method='GET',body){const r=await fetch(origin+route,{method,headers:{Authorization:'Bearer '+token(actor),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json()}}
try{
 const p={requestKey:uid(555),theme:'SIMULAÇÃO 1'};
 const prep=await call(a,'/v1/native/prepare','POST',p);ck(prep.status===200,'prepare');ck(repo.quota(a).used===0,'preview free');
 const confirmed={...p,expiry:prep.data.expiry,proof:prep.data.proof,confirmed:true};
 ck((await call(a,'/v1/corrections','POST',{...confirmed,confirmed:false})).status===400,'unconfirmed');ck((await call(b,'/v1/corrections','POST',confirmed)).status===400,'proof bound actor');
 ck((await call(a,'/v1/corrections','POST',{...confirmed,theme:'SIMULAÇÃO 2'})).status===400,'proof bound theme');ck((await call(a,'/v1/corrections','POST',{...confirmed,expiry:1})).status===400,'expired');
 ck((await call(a,'/v1/corrections','POST',{...confirmed,proof:'f'.repeat(64)})).status===400,'tampered proof');
 ck((await call(a,'/v1/corrections','POST',{requestKey:uid(555),theme:'SIMULAÇÃO 1',imageBase64:f.bytes.toString('base64')})).status===400,'legacy route blocked');
 ck(repo.quota(a).used===0,'invalid requests free');
 // Recovery: stale reserved, running with private image, and reconcile; fresh untouched.
 const x=repo.reserve(a,uid(800),s.sha('stale-running'),s.rubricId,1,1);ck(repo.claim(a,x.job_id),'claim');ck(repo.put(a,x.job_id,f.bytes,'image/png'),'private');
 const y=repo.reserve(b,uid(801),s.sha('stale-reserved'),s.rubricId,1,1);
 const z=repo.reserve(admin,uid(802),s.sha('fresh'),s.rubricId,1,1);
 query("update professor_nexus.jobs set touched_at=clock_timestamp()-interval '16 minutes' where id in ("+esc(x.job_id)+","+esc(y.job_id)+")");
 ck(repo.recover()===2,'recover stale');ck(repo.recover()===0,'recover idempotent');ck(query('select count(*) from professor_nexus.private_images')==='0','orphan image purged');
 ck(repo.quota(a).used===0&&repo.quota(b).used===0,'quota restored');ck(repo.quota(admin).used===1,'fresh retained');
 ck(!repo.put(a,x.job_id,f.bytes,'image/png'),'late write blocked');assert.throws(()=>repo.finish(a,x.job_id,'completed',0,{kind:'estimate'}));n++;
 repo.finish(admin,z.job_id,'cancelled',0,null);
 ck(query("select has_function_privilege('authenticated','professor_nexus.recover_simulation()','EXECUTE')",false)==='f','recovery restricted');
 browser=await chromium.launch({headless:true});fs.mkdirSync('pn-evidence',{recursive:true});
 async function open(actor,width){const ctx=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block',reducedMotion:'reduce'});const page=await ctx.newPage();const err=[],external=[];page.on('pageerror',e=>err.push(e.message));await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===origin||u.protocol==='data:'||u.protocol==='blob:')return r.continue();if(u.href!=='https://fonts.googleapis.com/css2?family=Saira+Stencil+One&display=swap')external.push(u.href);return r.abort()});if(actor)await page.addInitScript(t=>{window.MO_PN_SESSION=async()=>t},token(actor));await page.goto(origin+'/oro.html');await page.getByRole('button',{name:'Abrir professor'}).click();await page.getByRole('button',{name:'Conectar sessão de ensaio'}).click();return {ctx,page,err,external}}
 let g=await open(null,390);await g.page.getByText('Sessão indisponível ou expirada. Reconecte.').waitFor();ck(await g.page.getByRole('button',{name:'Carregar transcrição sintética'}).isHidden(),'anonymous blocked');await g.ctx.close();
 for(const [actor,width,total] of [[a,390,3],[admin,1440,4]]){
  g=await open(actor,width);const p=g.page;await p.getByRole('button',{name:'Carregar transcrição sintética'}).waitFor();ck(await p.locator('#pn-root .pn-native').isVisible(),'native panel');
  for(let i=1;i<=total;i++){
   await p.locator('#pn-sample').selectOption('SIMULAÇÃO '+i);await p.getByRole('button',{name:'Carregar transcrição sintética'}).click();await p.getByText('Conferir transcrição',{exact:true}).waitFor();ck(await p.locator('.pn-lines li').count()===20,'transcript lines');ck(await p.getByRole('button',{name:'Confirmar e simular correção'}).isDisabled(),'checkbox required');
   await p.locator('#pn-confirm').check();await p.getByRole('button',{name:'Confirmar e simular correção'}).click();await p.locator('.pn-native .pn-score').waitFor();ck((await p.locator('.pn-native .pn-score').textContent()).includes('15.95'),'computed report');ck(await p.locator('.pn-native .pn-error').textContent()==='exige','evidence');
  }
  await p.locator('#pn-root .pn-native').screenshot({path:'pn-evidence/native-'+width+'.png',animations:'disabled'});
  ck(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no overflow');
  if(actor===a){await p.locator('#pn-sample').selectOption('SIMULAÇÃO 4');await p.getByRole('button',{name:'Carregar transcrição sintética'}).click();await p.locator('#pn-confirm').check();await p.getByRole('button',{name:'Confirmar e simular correção'}).click();await p.getByText('Limite semanal atingido: 3 correções.').waitFor();ck(repo.quota(a).used===3,'fourth blocked');}
  await p.getByRole('tab',{name:'Histórico'}).click();ck(await p.locator('.pn-native-history details').filter({has:p.locator('summary', {hasText:'Resultado simulado'})}).count()===total,'history count');
  await p.getByRole('tab',{name:'Evolução'}).click();ck(await p.locator('.pn-native-evolution progress').count()===total,'evolution chart');
  ck(g.err.length===0,g.err.join(';'));ck(g.external.length===0,'external');
  if(actor===a){const items=repo.history(a);ck((await call(b,'/v1/history/'+items[0].job_id,'DELETE')).status===404,'foreign erase denied');await p.getByRole('tab',{name:'Histórico'}).click();await p.locator('.pn-native-history>details>summary').first().click();await p.getByRole('button',{name:'Excluir conteúdo deste relatório'}).first().click();await p.getByRole('button',{name:'Confirmar exclusão'}).first().click();await p.waitForFunction(()=>document.querySelectorAll('.pn-native-history>details').length===2);ck(repo.history(a).length===2&&repo.quota(a).used===3,'erase preserves accounting');ck(query("select report->>'deleted' from professor_nexus.jobs where id="+esc(items[0].job_id))==='true','tombstone');}
  await p.getByRole('button',{name:'Minimizar professor'}).click();await p.getByRole('button',{name:'Abrir professor'}).click();await p.getByRole('tab',{name:'Histórico'}).click();ck(await p.locator('.pn-native-history>details').count()===0,'minimize clears private DOM');
  await g.ctx.close();
 }
 ck(repo.history(b).length===0,'isolated history');ck(query('select count(*) from professor_nexus.private_images')==='0','zero retained images');ck(query("select coalesce(sum(actual_microusd),0) from professor_nexus.jobs where rubric_id="+esc(s.rubricId))==='0','zero costs');
 console.log('PN_NATIVE_PASS '+n+' checks: actual ORO UI, HTTP, signed fixture sessions, PostgreSQL, transcript confirmation, report, quota, erasure and crash recovery');
}finally{if(browser)await browser.close();await new Promise(r=>app.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
