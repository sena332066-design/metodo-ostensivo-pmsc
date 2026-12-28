'use strict';
const fs=require('node:fs'),http=require('node:http'),cp=require('node:child_process'),zlib=require('node:zlib'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{chromium}=require('playwright-core');
const BASE='099170751b133730ea743320345ad8bbf531c6ba',cat='mo-nc-catalog.js';
const old=Buffer.from(cp.execFileSync('git',['show',BASE+':'+cat])),next=fs.readFileSync(cat),previous={};
for(const p of ['mapa.html','ostensivas.html'])previous[p]=cp.execFileSync('git',['show',BASE+':'+p]);
const parse=b=>JSON.parse(b.toString().slice(b.toString().indexOf('window.MO_NC_CATALOG=')+'window.MO_NC_CATALOG='.length,b.toString().lastIndexOf(';')));
const a=parse(old),b=parse(next);assert.deepEqual(a,b);assert.equal(JSON.stringify(a),JSON.stringify(b));assert.equal(Object.keys(b).length,180);assert.equal(Object.values(b).reduce((n,x)=>n+x.d.filter(d=>d!==null).length,0),720);
for(const p of ['mo-tac.js','mo-nc-core.js','mo-nc-long.js','mo-mic.js','ostensivas.js','mapa.js','base.js'])assert.ok(fs.readFileSync(p).equals(cp.execFileSync('git',['show',BASE+':'+p])),p+' modified');
const sizes=x=>({raw:x.length,gzip:zlib.gzipSync(x,{level:6}).length,brotli:zlib.brotliCompressSync(x).length});
const bytes={before:sizes(old),after:sizes(next),objects:180,distractors:720,canonicalSHA256:crypto.createHash('sha256').update(JSON.stringify(b)).digest('hex')};assert.ok(bytes.after.raw<bytes.before.raw);console.log('MO_PERF_BYTES '+JSON.stringify(bytes));
const mock=fs.readFileSync('pth/lab-mock.js'),types={html:'text/html; charset=utf-8',js:'application/javascript; charset=utf-8',css:'text/css; charset=utf-8',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'};
const cache=new Map();
const server=http.createServer((q,r)=>{const [_,mode,file]=new URL(q.url,'http://127.0.0.1').pathname.split('/');if(q.method!=='GET'||!['before','after'].includes(mode)||!file||!(/^[\w.-]+$/.test(file))||(!types[file.split('.').pop()])){r.writeHead(404);return r.end()}
const key=mode+'/'+file;let content=cache.get(key);if(!content){let buf;if(file==='config.js')buf=mock;else if(file===cat)buf=mode==='before'?old:next;else if(mode==='before'&&previous[file])buf=previous[file];else if(fs.existsSync(file))buf=fs.readFileSync(file);else{r.writeHead(404);return r.end()}content=zlib.gzipSync(buf,{level:6});cache.set(key,content)}
r.writeHead(200,{'Content-Type':types[file.split('.').pop()],'Content-Encoding':'gzip','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none'; worker-src 'none'"});r.end(content)});
const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser,checks=0;const rows=[];
try{browser=await chromium.launch({headless:true});for(const file of ['ostensivas.html','mapa.html']){
 const results={before:[],after:[]};let reference=null;
 for(let rep=0;rep<3;rep++)for(const mode of (rep%2?['after','before']:['before','after'])){
 const p=await browser.newPage({viewport:{width:390,height:850},reducedMotion:'reduce',serviceWorkers:'block'});const err=[],outside=[];p.on('pageerror',e=>err.push(e.message));
 await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===origin)return r.continue();if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('/supabase/'))return r.fulfill({contentType:'application/javascript',body:'/* SDK mock */'});outside.push(u.hostname);return r.abort()});
 const cdp=await p.context().newCDPSession(p);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:40,downloadThroughput:200000,uploadThroughput:100000});await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 const target=file==='mapa.html'?'#nc-content':'#go';
 await p.goto(origin+'/'+mode+'/'+file,{waitUntil:'domcontentloaded'});await p.locator(target).waitFor({state:'visible'});
 const measure=await p.evaluate(()=>{const t=performance.getEntriesByType('resource').find(x=>x.name.includes('mo-nc-catalog.js'));return {readyMs:Math.round(performance.now()),catalogEncoded:t?.encodedBodySize,catalogDecoded:t?.decodedBodySize,totalEncoded:performance.getEntriesByType('resource').reduce((n,x)=>n+x.encodedBodySize,0),catalogCount:Object.keys(window.MO_NC_CATALOG||{}).length,tacCount:window.MO_TAC?.bank.length,requests:window.__pthMockCalls.length}});
 assert.equal(measure.catalogCount,180);assert.equal(measure.tacCount,180);assert.equal(measure.catalogEncoded,bytes[mode].gzip);assert.equal(measure.catalogDecoded,bytes[mode].raw);assert.equal(measure.requests,0);checks+=5;
 const texts=[];if(file==='mapa.html'){for(const name of ['memoria','intervencoes']){await p.locator('[data-nc="'+name+'"]').click();await p.locator('#nc-content[data-module="'+name+'"]').waitFor();texts.push(await p.locator('#nc-content').innerText())}}else{await p.locator('#go').click();await p.locator('#a0').waitFor();texts.push(await p.locator('#oq').innerText());assert.equal(await p.locator('.oq-alt').count(),5);checks++}
 const state=texts.map(t=>t.replace(/\s+/g,' ').trim());if(reference===null)reference=state;else{assert.deepEqual(state,reference,file+' '+mode+' view equivalence');checks++}
 assert.deepEqual(err,[]);assert.deepEqual(outside,[]);assert.equal(await p.evaluate(()=>window.__pthMockCalls.length),0);checks+=3;
 results[mode].push(measure);await p.close()}
 const stats={file,before:results.before,after:results.after,medianBeforeMs:median(results.before.map(x=>x.readyMs)),medianAfterMs:median(results.after.map(x=>x.readyMs))};rows.push(stats)}
 console.log('MO_PERF_BROWSER_PASS '+JSON.stringify({checks,sessions:12,scope:'actual NC/QO markup, static real catalogues, synthetic mock, gzip localhost, CDP 4x CPU/200kBps/40ms',rows}));
}finally{if(browser)await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
