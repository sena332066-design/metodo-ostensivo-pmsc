'use strict';
const {chromium}=require('playwright-core'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict'),path=require('node:path');
const root=process.cwd(),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.svg':'image/svg+xml'};
const server=http.createServer((q,r)=>{let p=path.resolve(root,'.'+new URL(q.url,'http://localhost').pathname);if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){r.writeHead(404);return r.end()}r.setHeader('Content-Type',mime[path.extname(p)]||'application/octet-stream');r.end(fs.readFileSync(p))});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser,n=0;const ck=(v,m)=>{assert.ok(v,m);n++};const origin='http://127.0.0.1:'+server.address().port;try{
browser=await chromium.launch({headless:true});fs.mkdirSync('pn-evidence',{recursive:true});
for(const width of [320,390,768,1440]){
const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',serviceWorkers:'block'}),p=await ctx.newPage(),errors=[],out=[],writes=[];
p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>{const q=r.request(),u=new URL(q.url());if(q.method()!=='GET'&&q.method()!=='HEAD'){writes.push(q.method()+' '+u.href);return r.abort()}if(u.origin===origin||u.protocol==='blob:'||u.protocol==='data:')return r.continue();if(u.href!=='https://fonts.googleapis.com/css2?family=Saira+Stencil+One&display=swap')out.push(u.href);return r.abort()});
await p.goto(origin+'/oro.html');await p.locator('#pn-root').waitFor();ck(await p.locator('#pn-shell').isHidden(),'collapsed');ck(await p.locator('h1.oro-title').count()===1,'course');await p.getByRole('button',{name:'Abrir professor'}).click();ck(await p.locator('#pn-shell').isVisible(),'open');await p.locator('.pn-personal summary').click();ck(await p.locator('.pn-personal textarea').evaluate(e=>e.readOnly),'manual command readonly');ck((await p.locator('.pn-personal textarea').inputValue()).includes('PILOTO INDIVIDUAL'),'manual command');ck((await p.locator('.pn-personal').textContent()).includes('Não é conexão automática'),'no integration claim');await p.locator('.pn-personal summary').click();await p.locator('.pn-art img').evaluate(e=>e.decode());ck(await p.locator('.pn-art img').evaluate(e=>e.naturalWidth===960),'official poster');ck(await p.locator('.pn-art img').evaluate(e=>{const r=e.getBoundingClientRect();return Math.abs(r.width/r.height-4/3)<.04}),'poster aspect ratio');
ck(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width);ck(await p.locator('.pn-art video').isHidden(),'no autoplay');ck(await p.locator('.pn-art video').getAttribute('src')===null,'no prefetch video');
await p.getByRole('tab',{name:'Histórico'}).click();ck(await p.locator('#pn-panel-1').isVisible(),'history');await p.getByRole('tab',{name:'Evolução'}).click();ck(await p.locator('#pn-panel-2').isVisible(),'evolution');await p.getByRole('tab',{name:'Correção'}).click();
const img=await p.evaluate(()=>{let c=document.createElement('canvas');c.width=400;c.height=500;return c.toDataURL('image/png').split(',')[1]});
await p.locator('#pn-photo').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(img,'base64')});await p.getByRole('button',{name:'Conferir fotografia'}).waitFor();await p.waitForFunction(()=>!document.querySelector('#pn-root .pn-primary').disabled);ck(await p.locator('#pn-photo').evaluate(e=>e.files.length===1),'selected file retained');await p.getByRole('button',{name:'Conferir fotografia'}).click();ck((await p.locator('.pn-status').textContent()).includes('400 × 500'),'dimensions');
await p.screenshot({path:'pn-evidence/preview-'+width+'.png',animations:'disabled',fullPage:true});
await p.getByRole('button',{name:'Remover',exact:true}).click();ck(await p.locator('.pn-preview').isHidden(),'remove');ck(await p.locator('#pn-photo').evaluate(e=>e.files.length===0),'file removed');ck(await p.getByRole('button',{name:'Conferir fotografia'}).isDisabled(),'disabled');
await p.locator('#pn-photo').setInputFiles({name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('not image')});await p.waitForFunction(()=>document.querySelector('.pn-status').textContent.includes('Não foi possível'));ck(await p.locator('.pn-preview').isHidden(),'invalid');
await p.getByRole('button',{name:'Minimizar professor'}).click();ck(await p.locator('#pn-shell').isHidden(),'minimize');ck(await p.locator('h1.oro-title').count()===1,'course intact');
ck(errors.length===0,errors.join(';'));ck(out.length===0,'unexpected external request '+out.join(';'));ck(writes.length===0,'unexpected write '+writes.join(';'));await ctx.close();
}
for(const width of [390,1440]){
 const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'no-preference',serviceWorkers:'block'}),p=await ctx.newPage();
 await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await p.goto(origin+'/oro.html');await p.getByRole('button',{name:'Abrir professor'}).click();
 await p.getByRole('button',{name:'Reproduzir apresentação'}).click();await p.waitForFunction(()=>{const v=document.querySelector('#pn-root video');return v&&v.readyState>=2&&v.currentTime>0});
 ck(await p.locator('#pn-root video').evaluate(v=>v.videoWidth>0&&v.videoHeight>0),'real video');
 ck((await p.locator('#pn-root video').getAttribute('src')).includes(width<700?'30fps':'60fps'),'variant selection');
 await p.getByRole('button',{name:'Minimizar professor'}).click();ck(await p.locator('#pn-root video').isHidden(),'stop on close');ck(await p.locator('#pn-root video').getAttribute('src')===null,'release media');await ctx.close();
}
console.log('PN_BROWSER_PASS '+n+' checks / 4 widths; 2 real media sessions; no uploads; inherited fonts blocked');
}finally{if(browser)await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
