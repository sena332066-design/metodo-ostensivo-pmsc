'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const mode=process.argv[2],dir=process.env.RUNNER_TEMP;
function read(p){return JSON.parse(fs.readFileSync(p,'utf8'))}
function log(k,x){console.log(k+' '+JSON.stringify(x))}
if(mode==='semgrep'){
 const d=read(path.join(dir,'mo-semgrep.json'));const results=d.results||[],by={};
 for(const r of results)by[r.check_id]=(by[r.check_id]||0)+1;
 log('MO_SEMGREP_SUMMARY',{findings:results.length,rules:by,errors:(d.errors||[]).length,files:d.paths?.scanned?.length??null,scope:'regras locais selecionadas, nao pentest'});
 if((d.errors||[]).length)process.exitCode=1;
}else if(mode==='knip-prepare'){
 const dest=path.join(dir,'mo-knip');fs.mkdirSync(dest,{recursive:true});
 const tracked=cp.execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
 const js=tracked.filter(p=>/^[^/]+\.js$/.test(p)),html=tracked.filter(p=>/^[^/]+\.html$/.test(p)),entry=new Set();
 for(const p of html)for(const m of fs.readFileSync(p,'utf8').matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)){const f=m[1].split(/[?#]/)[0].replace(/^\.\//,'');if(js.includes(f))entry.add(f)}
 for(const p of js)fs.copyFileSync(p,path.join(dest,p));
 fs.writeFileSync(path.join(dest,'package.json'),JSON.stringify({name:'mo-knip-classic',version:'1.0.0',private:true}));
 fs.writeFileSync(path.join(dest,'knip.json'),JSON.stringify({entry:[...entry],project:['*.js']}));
 log('MO_KNIP_SCOPE',{files:js.length,html:html.length,entries:entry.size,classicGlobals:true});
}else if(mode==='knip'){
 const d=read(path.join(dir,'mo-knip.json'));assert.ok(Array.isArray(d.files));log('MO_KNIP_SUMMARY',{fileCandidates:d.files.length,files:d.files.map(x=>path.basename(x)),scope:'HTML literal entries; classic globals/dynamic refs require manual review'});
}else if(mode==='sdk'){
 const d=read(path.join(dir,'mo-sdk-audit.json'));if(d.error||!d.metadata?.vulnerabilities)throw Error('npm audit sem resultado valido');
 log('MO_SDK_SUMMARY',{version:'2.49.4',vulnerabilities:d.metadata.vulnerabilities,dependencies:d.metadata.dependencies,scope:'resolucao npm atual do SDK fixado; nao equivale ao bundle UMD entregue pelo CDN'});
}else if(mode==='lighthouse'){
 const rows=fs.readdirSync(dir).filter(f=>/^mo-lh-\d+\.json$/.test(f)).sort().map(f=>{const d=read(path.join(dir,f));if(d.runtimeError||!d.categories?.performance||!d.audits?.['largest-contentful-paint'])throw Error('Lighthouse incompleto '+f);
 const a=d.audits;return {run:f,score:Math.round(d.categories.performance.score*100),fcpMs:Math.round(a['first-contentful-paint'].numericValue),lcpMs:Math.round(a['largest-contentful-paint'].numericValue),tbtMs:Math.round(a['total-blocking-time'].numericValue),cls:Number(a['cumulative-layout-shift'].numericValue.toFixed(3)),bytes:Math.round(a['total-byte-weight'].numericValue),lighthouse:d.lighthouseVersion}});
 assert.equal(rows.length,3);for(const r of rows)assert.ok([r.score,r.fcpMs,r.lcpMs,r.tbtMs,r.cls,r.bytes].every(Number.isFinite));log('MO_LIGHTHOUSE_SUMMARY',{scope:'PTH QO normal inicial, mobile simulated, local, three runs',rows});
}
