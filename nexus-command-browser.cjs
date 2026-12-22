const {chromium}=require('playwright-core'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const base=Array.from({length:31},(_,i)=>({cod:'X'+i,titulo:'Fonte fictícia '+i,ultima_valida:new Date().toISOString(),ultima_auto:new Date().toISOString(),estado_auto:'BASELINE'}));
const allowed=new Set(['nexus.html','nexus.js','nexus.css','nexus-fx.css','nexus-fx.js','nexus-sentinel.css','nexus-robo2.css','nexus-robo3.css','nexus-robo2.js','nexus-command.css','nexus-policial.svg','mo-icon.svg']);
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1);
 if(name==='config.js'){res.writeHead(200,{'Content-Type':'application/javascript'});res.end("window.MO_CONFIG={url:location.origin.replace('127.0.0.1','127.0.0.1'),publishableKey:'test'};localStorage.setItem('sb-127-auth-token',JSON.stringify({access_token:'TEST'}));");return}
 if(!allowed.has(name)){res.writeHead(404);res.end();return}
 const ext=name.split('.').pop();res.writeHead(200,{'Content-Type':({html:'text/html; charset=utf-8',js:'application/javascript; charset=utf-8',css:'text/css',svg:'image/svg+xml'})[ext]});res.end(fs.readFileSync(name));
});
const makeJob=(estado,n=0,v=0)=>({id:'test',estado,total:31,processadas:n,validas:v,falhas:n-v,alteracoes:0,solicitado_em:new Date().toISOString(),concluido_em:['complete','partial'].includes(estado)?new Date().toISOString():null});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 let n=0;
 for(const [width,mode] of [[360,'idle'],[390,'idle'],[768,'running'],[1280,'idle'],[390,'alert'],[390,'offline'],[390,'partial']]){
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});let j=mode==='running'?makeJob('running',15,14):mode==='partial'?makeJob('partial',29,27):null,acked=false,posts=0;
  const err=[];page.on('pageerror',e=>err.push(e.message));
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url());if(u.hostname!=='127.0.0.1')return route.abort();
   if(!u.pathname.startsWith('/rest/v1/'))return route.continue();
   const path=u.pathname.slice(9);if(mode==='offline')return route.fulfill({status:503,body:'{}'});
   let rows=[];const a={consulta:'test-alert',cod:'LI-03',titulo:'Norma fictícia',criado_em:new Date().toISOString(),conferido_em:acked?new Date().toISOString():null,fonte:'https://example.com/',diferencas:{escopo:'documento_integral',ids:['#002'],trecho_anterior:'<script>não executar</script>',trecho_atual:'Exemplo '.repeat(40)}};
   if(route.request().method()==='POST'){posts++;if(path==='rpc/nexus_solicitar_varredura'){j=makeJob('queued');return route.fulfill({json:{resultado:'aceita'}})}if(path==='nexus_alertas_conferidos'){acked=true;return route.fulfill({status:201,body:''})}return route.fulfill({status:400,body:'{}'})}
   if(path==='nexus_status_geral')rows=base;
   if(path==='nexus_varredura_status')rows=j?[j]:[];
   if(path==='nexus_alertas_painel'&&mode==='alert'&&(u.searchParams.get('conferido_em')==='is.null'?!acked:acked))rows=[a];
   return route.fulfill({status:200,headers:{'content-type':'application/json','content-range':'0-0/'+rows.length},body:JSON.stringify(rows)});
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/nexus.html');
  await page.waitForFunction(()=>document.querySelector('#nxAlertCount').textContent!=='—'||document.querySelector('#nxAndroid').getAttribute('data-health')==='unknown'&&document.querySelector('#nxScan span').textContent==='Tentar novamente');
  const c=(name,ok)=>{assert.ok(ok,width+' '+mode+' '+name);n++};
  c('no overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));
  c('three panels',await page.locator('main > section').count()===3);
  c('robot loads',await page.locator('.nx-portrait').evaluate(e=>e.complete&&e.naturalWidth>0));
  c('controls fit',await page.locator('#nxScan').evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=document.documentElement.clientWidth+1}));
  c('no page errors',err.length===0);
  c('no redundant panels',await page.locator('#nxHistoryFold,#nxNormFold,#nxCov,.nx-gauges').count()===0);
  if(mode==='idle'){c('ready',await page.locator('#nxScan').isEnabled());c('idle visual restrained',await page.locator('.nx-android-scan').evaluate(e=>getComputedStyle(e).display==='none'));await page.locator('#nxScan').click();await page.waitForFunction(()=>document.querySelector('#nxScan span').textContent==='Acompanhar varredura');c('request persisted in mock',posts===1);c('queue not running',await page.locator('#nxAndroid').getAttribute('data-scan')==='idle');c('button remains responsive',await page.locator('#nxScan').isEnabled())}
  if(mode==='running'){c('real progress',await page.locator('#nxProgressBar').evaluate(e=>e.value===15));c('running state',await page.locator('#nxAndroid').getAttribute('data-scan')==='running');await page.emulateMedia({reducedMotion:'no-preference'});c('scan animation',await page.locator('.nx-android-scan').evaluate(e=>getComputedStyle(e).animationDuration==='2.2s'&&getComputedStyle(e).display!=='none'));await page.emulateMedia({reducedMotion:'reduce'});c('reduced motion',await page.locator('.nx-android-scan').evaluate(e=>getComputedStyle(e).animationName==='none'))}
  if(mode==='alert'){await page.locator('.nx-alert-card summary').click();c('literal markup',await page.locator('.nx-before').textContent()==='<script>não executar</script>');c('alert fits',await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));await page.getByRole('button',{name:'Marcar como conferido'}).click();await page.waitForFunction(()=>document.querySelector('#nxAlertCount').textContent==='0 pendentes');c('ack persisted',posts===1);await page.locator('#nxReviewed').click();await page.locator('.nx-alert-card').waitFor();c('history retained',(await page.locator('.nx-alert-card').textContent()).includes('Conferido em'))}
  if(mode==='offline'){c('retry possible',await page.locator('#nxScan').isEnabled());c('unknown',await page.locator('#nxAndroid').getAttribute('data-health')==='unknown')}
  if(mode==='partial'){c('partial state',(await page.locator('#nxScanMessage').textContent()).includes('parcial'));c('missing remains missing',(await page.locator('#nxInfo').textContent()).includes('27/31'))}
  console.log('BROWSER_CASE',width,mode,'OK');await page.close()
 }
 console.log('COMMAND_BROWSER_PASS: '+n+' checks / 7 scenarios')
 }finally{if(browser)await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});