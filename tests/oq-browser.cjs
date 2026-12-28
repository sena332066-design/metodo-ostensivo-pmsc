'use strict';
/* PTH: navegador real, dados exclusivamente sintéticos, sem Supabase de produção. */
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const lab=process.env.MO_LAB_BUILD==='1';
const root=path.resolve(__dirname,'..',...(lab?['mo-preview']:[]));
const types={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'application/javascript; charset=utf-8',svg:'image/svg+xml',png:'image/png',webp:'image/webp',webmanifest:'application/manifest+json'};
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://127.0.0.1').pathname.slice(1);
 if(!lab&&name==='config.js'){res.writeHead(200,{'Content-Type':types.js});return res.end('window.MO_CONFIG={url:"http://127.0.0.1:1",publishableKey:"synthetic-only"};')}
 if(!/^[A-Za-z0-9_.-]+$/.test(name)||!types[name.split('.').pop()]||!fs.existsSync(path.join(root,name))){res.writeHead(404);return res.end();}
 res.writeHead(200,{'Content-Type':types[name.split('.').pop()],'Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(root,name)));
});
const q={id:'synthetic-question',subject:'#023',tipo:'A',n:1,banco:'principal',stem:'Questão sintética de interface. Selecione a opção indicada pelo teste.',alts:['Apenas I.','Apenas II.','Uma alternativa de comprimento superior a oitenta e cinco caracteres para conferir a quebra de linha, o espaço de leitura e o alinhamento dos controles sem invadir o texto.','Apenas III.','Apenas IV.'],gab:0,comment:'Comentário sintético para testar a resolução imediata.',art:'Fixture',tag:'Teste visual'};
async function run(browser,width,mode,origin){
 const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce',serviceWorkers:'block'});
 page.setDefaultTimeout(10000);
 const errors=[],external=[],unexpected=[];page.on('request',r=>{if(r.url().includes('unexpected-security'))unexpected.push(r.url())});page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(new URL(r.url()).origin!==origin)external.push(r.url())});
 let checks=0;const ck=(name,ok)=>{assert.ok(ok,width+' '+mode+' '+name);checks++};
 const seed={...q,stem:q.stem+' <img src="/unexpected-security.png" onerror="window.__unsafe=true">',comment:q.comment+' <svg onload="window.__unsafe=true"></svg>'};const fixture=mode==='ref'?{...seed,id:'synthetic-ref',n:101,banco:'reforco'}:seed;
 if(!lab)await page.addInitScript(({fixture,mode})=>{
  const bank=mode==='rec'?Array.from({length:20},(_,i)=>({...fixture,id:'synthetic-recovery-'+i,n:i+1})): [fixture];
  const tables={mo_questions:bank,mo_attempts:[],mo_state:[{records:[],version:1}],mo_recuperacao:mode==='rec'?bank.map(x=>({question_id:x.id,subject:x.subject,pendente:true,tag:x.tag})):[],mo_reforco_pendente:mode==='ref'?[{question_id:fixture.id,subject:fixture.subject,tag:fixture.tag}]:[],mo_reforco_necessidade:mode==='ref'?[{subject:fixture.subject,tag:fixture.tag,necessidades:20}]:mode==='normal'?[{subject:fixture.subject,tag:fixture.tag,necessidades:28}]:[],mo_game_state:[],mo_game_medals:[],mo_game_events:[]};
  window.__pthMockCalls=[];
  const cl={auth:{getSession:async()=>({data:{session:{user:{id:'synthetic-test-user'}}}}),getUser:async()=>({data:{user:{id:'synthetic-test-user'}}})},
    from(table){let rows=[...(tables[table]||[])];let count=rows.length;
      const result=()=>({data:rows,count,error:null});
      const chain={select(){return chain},order(){return chain},eq(k,v){rows=rows.filter(r=>r[k]===v);return chain},in(k,vs){rows=rows.filter(r=>vs.includes(r[k]));return chain},
       range(a,b){count=rows.length;rows=rows.slice(a,b+1);return Promise.resolve(result())},
       maybeSingle:async()=>({data:rows[0]||null,error:null}),
       then(ok,bad){return Promise.resolve(result()).then(ok,bad)}};
      return chain},
    rpc:async(name,args)=>{window.__pthMockCalls.push({name,args});return {data:null,error:{message:'RPC bloqueada no ambiente sintético'}}}};
  window.supabase={createClient:()=>cl};window.MO_SESSION_CLIENT=cl;
 },{fixture,mode});
 await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin===origin)return route.continue();
   if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('supabase'))return route.fulfill({contentType:'application/javascript',body:'/* cliente sintético já injetado */'});
   return route.abort();
 });
 const loc=s=>page.locator(s);
 const fit=()=>page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1);
 const draft=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),lab?'oq_draft_pth-demo-'+mode:'oq_draft_synthetic-test-user');
 const select=async()=>{await loc('input[name=micconf][value="4"]').check();await loc('input[name=micmethod][value="rec"]').check()};
 const visible=async s=>{await loc(s).waitFor({state:'visible'});return true};
 try{
  await page.goto(origin+'/ostensivas.html'+(lab?'?mode='+mode:''));
  if(lab){ck('aviso laboratório',await loc('.lab-banner').isVisible());ck('CSP bloqueia rede',await page.evaluate(()=>document.querySelector('meta[http-equiv="Content-Security-Policy"]').content.includes("connect-src 'none'")));ck('sem banco TAC real',await page.evaluate(()=>window.MO_TAC.bank.length===0&&Object.keys(window.MO_NC_CATALOG).length===0));}
  if(mode==='normal'){await visible('#ref-waiting');ck('reforço pendente sem bloqueio',await loc('#go').isEnabled()&&await loc('#mand').count()===0&&/28 necessidades/.test(await loc('#ref-waiting').textContent()));}
  await loc(mode==='normal'?'#go':'#mand').click();
  await visible('#a0');
  if(!lab)ck('enunciado como texto',await loc('.card:has(>.oq-alt)').textContent().then(t=>t.includes('<img src='))&&await loc('.card:has(>.oq-alt) img[src*="unexpected-security"]').count()===0);ck('cinco alternativas',await loc('.oq-alt').count()===5);
  ck('SDO medidas computadas',await loc('#a0').evaluate(e=>{const s=getComputedStyle(e),t=getComputedStyle(e.querySelector('.oq-txt')),r=getComputedStyle(e.querySelector('.oq-cut'));return s.gap==='8px'&&s.padding==='7px'&&s.borderRadius==='10px'&&t.fontSize==='16px'&&r.width==='48px'&&r.height==='44px'}));
  ck('sem rolagem horizontal',await fit());
  ck('alvo de toque',await loc('#a0 .oq-cut').evaluate(e=>e.getBoundingClientRect().width>=44&&e.getBoundingClientRect().height>=44));
  ck('alternativa curta sem linha extra',await loc('#a0').evaluate(e=>getComputedStyle(e).gridTemplateAreas==='"letter answer cut"'));
  if(width<=520)ck('grade cognitiva mobile',await loc('.mic-choice-grid').first().evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length===1));
  ck('alternativa longa sem corte',await loc('#a2 .oq-txt').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  if(mode==='ref')ck('rótulo reforço',/Reforço/.test(await loc('.card:has(>.oq-alt)>.eyebrow').textContent())&&!/Bateria 11/.test(await loc('.card:has(>.oq-alt)>.eyebrow').textContent()));
  if(mode==='rec')ck('rótulo recuperação',/Recuperação/.test(await loc('.card:has(>.oq-alt)>.eyebrow').textContent()));
  await loc('#a1 .oq-cut').click();
  ck('eliminar',await loc('#a1').evaluate(e=>e.classList.contains('struck'))&&await loc('#a1 .oq-cut').getAttribute('aria-pressed')==='true');
  ck('ação de restaurar',/Restaurar/.test(await loc('#a1 .oq-cut').getAttribute('aria-label')));
  await loc('#a1 .oq-cut').click();
  ck('restaurar',await loc('#a1').evaluate(e=>!e.classList.contains('struck')));
  await loc('#a1 .oq-mark').click();
  await loc('#resp').click();
  ck('exige confiança e estratégia',/confiança/.test(await loc('#msg').textContent()));
  await select();await loc('#resp').click();
  await visible('.oq-result-bad');
  ck('feedback vermelho e verde',await loc('#a1.bad').count()===1&&await loc('#a0.ok').count()===1);
  ck('SDO cores computadas de feedback',await page.evaluate(()=>getComputedStyle(document.querySelector('#a0')).backgroundColor==='rgb(18, 60, 48)'&&getComputedStyle(document.querySelector('#a1')).backgroundColor==='rgb(67, 39, 44)'));
  if(!lab)ck('comentário como texto',await loc('.oq-result-comment').textContent().then(t=>t.includes('<svg onload='))&&await loc('.oq-result-comment svg').count()===0);ck('comentário imediato',/Comentário sintético/.test(await loc('.oq-result-comment').textContent()));
  ck('escolha salva antes da homologação',(await draft()).pending.c.m===1&&(await draft()).results.length===0);
  ck('controles eliminatórios inativos',await loc('#a1 .oq-cut').isHidden());
  ck('correção cabe no viewport',await fit());
  if(mode==='normal'){
   await page.reload();await loc('#resume').click();await visible('.oq-result-bad');
   ck('retoma correção sem mudar resposta',await loc('#a1.bad').count()===1&&(await draft()).pending.c.m===1);
   await loc('input[name=micprimary][value="incerto"]').check();await loc('#adv').click();
   if(await loc('#tacskip').count())await loc('#tacskip').click();
   await loc('#adv').click();await visible('#a0 .oq-cut');
   ck('contra-ataque',/Contra-ataque/.test(await loc('.oq-head').textContent()));
   await loc('#a2 .oq-cut').click();ck('riscar no contra-ataque',await loc('#a2.struck').count()===1);
   await loc('#a0 .oq-mark').click();await select();await loc('#resp').click();
   await visible('.oq-result:not(.oq-result-bad)');
   const d=await draft();
   ck('erro inicial preservado e CA separado',d.results.length===2&&d.results[0].ok===false&&!d.results[0].retest&&d.results[1].ok===true&&d.results[1].retest===true);
  }
  ck('zero RPC no teste',await page.evaluate(()=>window.__pthMockCalls.length===0));
  if(lab){ck('configuração sem Supabase',await page.evaluate(()=>window.MO_CONFIG.publishableKey==='synthetic-only'));ck('nenhuma chamada ao banco real',external.every(u=>!u.includes('supabase.co')));const denied=await page.evaluate(async()=>{try{await fetch(location.origin+'/config.js');return false}catch{return true}});ck('fetch bloqueado pelo CSP',denied);ck('RPC local rejeitada',await page.evaluate(async()=>!!(await window.MO_SESSION_CLIENT.rpc('mo_homologar_bloco',{})).error));}
  ck('sem execução ou requisição do conteúdo',unexpected.length===0&&await page.evaluate(()=>!window.__unsafe));ck('sem exceções JS',errors.length===0);
  console.log('PTH_CASE',width,mode,checks,'OK');
  return checks;
 }finally{await page.close()}
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;let browser,total=0;
 try{browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined});
 for(const [w,m] of [[320,'normal'],[390,'normal'],[768,'normal'],[1280,'normal'],[390,'ref'],[390,'rec']])total+=await run(browser,w,m,origin);
 console.log('PTH_PASS',total,'checks / 6 scenarios');
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
