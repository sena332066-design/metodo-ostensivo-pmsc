'use strict';
const {chromium}=require('playwright-core'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict'),path=require('node:path');
const root=process.cwd(),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.svg':'image/svg+xml'};
const server=http.createServer((q,r)=>{let p=path.resolve(root,'.'+new URL(q.url,'http://localhost').pathname);if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){r.writeHead(404);return r.end()}r.setHeader('Content-Type',mime[path.extname(p)]||'application/octet-stream');r.end(fs.readFileSync(p))});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser,n=0;const ck=(v,m)=>{assert.ok(v,m);n++};const origin='http://127.0.0.1:'+server.address().port;try{
browser=await chromium.launch({headless:true});fs.mkdirSync('pn-evidence',{recursive:true});
for(const width of [320,390,768,1440]){
const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',serviceWorkers:'block'}),p=await ctx.newPage(),errors=[],out=[];
p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===origin||u.protocol==='blob:'||u.protocol==='data:')return r.continue();out.push(u.href);return r.abort()});
await p.goto(origin+'/oro.html');await p.locator('#pn-root').waitFor();ck(await p.locator('#pn-shell').isHidden(),'collapsed');ck(await p.locator('h1.oro-title').count()===1,'course');await p.getByRole('button',{name:'Abrir professor'}).click();ck(await p.locator('#pn-shell').isVisible(),'open');await p.locator('.pn-art img').evaluate(e=>e.decode());ck(await p.locator('.pn-art img').evaluate(e=>e.naturalWidth===128),'official poster');
ck(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width);
await p.getByRole('tab',{name:'Histórico'}).click();ck(await p.locator('#pn-panel-1').isVisible(),'history');await p.getByRole('tab',{name:'Evolução'}).click();ck(await p.locator('#pn-panel-2').isVisible(),'evolution');await p.getByRole('tab',{name:'Correção'}).click();
const img=await p.evaluate(()=>{let c=document.createElement('canvas');c.width=400;c.height=500;return c.toDataURL('image/png').split(',')[1]});
await p.locator('#pn-photo').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(img,'base64')});await p.getByRole('button',{name:'Conferir fotografia'}).waitFor();await p.waitForFunction(()=>!document.querySelector('#pn-root .pn-primary').disabled);await p.getByRole('button',{name:'Conferir fotografia'}).click();ck((await p.locator('.pn-status').textContent()).includes('400 × 500'),'dimensions');
await p.screenshot({path:'pn-evidence/preview-'+width+'.png',animations:'disabled',fullPage:true});
await p.getByRole('button',{name:'Remover',exact:true}).click();ck(await p.locator('.pn-preview').isHidden(),'remove');ck(await p.getByRole('button',{name:'Conferir fotografia'}).isDisabled(),'disabled');
await p.locator('#pn-photo').setInputFiles({name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('not image')});await p.waitForFunction(()=>document.querySelector('.pn-status').textContent.includes('Não foi possível'));ck(await p.locator('.pn-preview').isHidden(),'invalid');
await p.getByRole('button',{name:'Minimizar professor'}).click();ck(await p.locator('#pn-shell').isHidden(),'minimize');ck(await p.locator('h1.oro-title').count()===1,'course intact');
ck(errors.length===0,errors.join(';'));ck(out.length===0,'external request '+out.join(';'));await ctx.close();
}
console.log('PN_BROWSER_PASS '+n+' checks / 4 widths; synthetic image; no external requests');
}finally{if(browser)await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
