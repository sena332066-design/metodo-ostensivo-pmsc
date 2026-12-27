'use strict';
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),index=fs.readFileSync(path.join(root,'index.html'),'utf8');
const links=[...index.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(x=>x[1].split('?')[0]);
const html='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">'+links.map(x=>'<link rel="stylesheet" href="'+x+'">').join('')+'</head><body class="holo-preview"><button id="trigger">Abrir aula fictícia</button><script src="aulas-nativas.js"></script></body></html>';
const server=http.createServer((req,res)=>{const f=new URL(req.url,'http://127.0.0.1').pathname.slice(1);if(!f){res.setHeader('Content-Type','text/html');return res.end(html)}if(!links.includes(f)&&f!=='aulas-nativas.js'){res.writeHead(404);return res.end()}res.setHeader('Content-Type',f.endsWith('.css')?'text/css':'application/javascript');res.end(fs.readFileSync(path.join(root,f)))});
const content='<h2>Seção sintética</h2><p>Material de teste, sem conteúdo pedagógico.</p><div class="oro-reading-card"><h3>Card explicativo</h3><p>Exemplo visual.</p></div>'+Array.from({length:26},(_,i)=>'<p>Parágrafo '+i+' de teste de rolagem e legibilidade. Texto exclusivamente fictício.</p>').join('')+'<div class="oro-reading-summary"><h3>Síntese de teste</h3><p>Fim.</p></div><script>window.injected=true</script><a href="javascript:alert(1)">Link inválido</a><a href="https://www.planalto.gov.br/">Fonte</a>';
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser,total=0;
try{browser=await chromium.launch({headless:true});for(const [width,id] of [[320,'#001'],[360,'#007'],[390,'#023'],[390,'#008'],[390,'#078'],[1280,'#023']]){
const page=await browser.newPage({viewport:{width,height:800},reducedMotion:'reduce',serviceWorkers:'block'});let n=0,errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());const ck=(name,v)=>{assert.ok(v,width+' '+id+' '+name);n++};await page.goto(origin);await page.locator('#trigger').focus();await page.evaluate(({id,content})=>MO_AULA.open({id,disciplina:'Sintética'},{version:1,title:'Aula fictícia para teste'},async()=>content),{id,content});
const d=page.locator('dialog.mo-native-reader'),scroll=d.locator('.mo-reader-scroll');await d.locator('h2').waitFor();ck('padrão compartilhado',await d.getAttribute('data-pvo')==='standard');
ck('laranja no cabeçalho',await d.locator('header').evaluate(e=>getComputedStyle(e).borderLeftColor==='rgb(245, 124, 0)'));
ck('fonte inicial 17',await d.locator('article').evaluate(e=>getComputedStyle(e).fontSize==='17px'));
ck('sem overflow horizontal',await scroll.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
ck('controles 44px',await d.locator('.oro-btn').evaluateAll(es=>es.every(e=>e.getBoundingClientRect().width>=44&&e.getBoundingClientRect().height>=44)));
ck('sanitização',await d.locator('article').evaluate(e=>!e.querySelector('script')&&!window.injected&&!e.querySelector('a').hasAttribute('href')&&e.querySelectorAll('a')[1].rel==='noopener noreferrer'));
for(let i=0;i<5;i++)await d.locator('button[aria-label="Aumentar fonte"]').click();
ck('limite 26',await d.locator('button[aria-label="Aumentar fonte"]').isDisabled()&&await d.locator('.mo-reader-font').textContent()==='26 px');
ck('sem overflow fonte máxima',await scroll.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
for(let i=0;i<6;i++)await d.locator('button[aria-label="Diminuir fonte"]').click();
ck('limite 14',await d.locator('button[aria-label="Diminuir fonte"]').isDisabled()&&await d.locator('.mo-reader-font').textContent()==='14 px');
await scroll.evaluate(e=>e.scrollTop=e.scrollHeight);await page.waitForFunction(()=>document.querySelector('.mo-reader-meter').value===100);ck('posição 100 sem revisão',await d.locator('.mo-reader-meter').getAttribute('aria-label')==='Posição da leitura, não revisão concluída');
await page.keyboard.press('Escape');ck('fecha e restaura foco',await d.count()===0&&await page.locator('#trigger').evaluate(e=>document.activeElement===e));
await page.evaluate(({id,content})=>{let fail=true;return MO_AULA.open({id,disciplina:'Sintética'},{version:1,title:'Falha fictícia'},async()=>{if(fail){fail=false;throw Error('fixture')}return content})},{id,content});ck('falha oferece retry',await page.getByRole('button',{name:'Tentar novamente'}).isVisible());await page.getByRole('button',{name:'Tentar novamente'}).click();await d.locator('h2').waitFor();ck('retry recupera',await d.locator('.mo-reader-progress').isVisible());
await d.getByRole('button',{name:'Voltar'}).click();ck('sem exceções JS',errors.length===0);total+=n;console.log('READER_CASE',width,id,n,'OK');await page.close();}
console.log('READER_PASS',total,'checks / 6 scenarios');
}finally{if(browser)await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
