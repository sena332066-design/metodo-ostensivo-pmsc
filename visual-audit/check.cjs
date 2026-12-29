'use strict';
const fs=require('node:fs'),cp=require('node:child_process'),assert=require('node:assert/strict');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const scope=p=>/^[^/]+\.(js|css|html|svg|webmanifest)$/.test(p)||/^oro\/aulas\/.*\.html$/.test(p);
const git=(...args)=>cp.execFileSync('git',args,{encoding:'utf8',maxBuffer:16*1024*1024});
const base=read('visual-audit/baseline.json'),reviews=read('visual-audit/reviews.json').reviews,manifest=read('saneamento/SDO_TOKENS.json'),ext=read('design-system/extensions.json');
let n=0;const ck=(v,m)=>{assert.ok(v,m);n++};
const origin=Object.fromEntries(git('ls-tree','-r','-z',base.origin).split('\0').filter(Boolean).map(l=>{const [meta,p]=l.split('\t');return [p,meta.split(' ')[2]]}).filter(([p])=>scope(p)));
ck(JSON.stringify(Object.entries(origin).sort())===JSON.stringify(Object.entries(base.files).sort()),'baseline divergente');
const current=Object.fromEntries(git('ls-files','-z').split('\0').filter(p=>p&&scope(p)&&fs.existsSync(p)).map(p=>[p,git('hash-object',p).trim()]));
function diff(a,b){return [...new Set([...Object.keys(a),...Object.keys(b)])].sort().filter(p=>(a[p]??null)!==(b[p]??null)).map(p=>({path:p,from:a[p]??null,to:b[p]??null}))}
function reviewed(x,rs){return rs.some(r=>r.path===x.path&&r.from===x.from&&r.to===x.to&&typeof r.reason==='string'&&r.reason.trim().length>=12&&['unit','browser','visual','motion','integrity'].every(k=>typeof r.evidence?.[k]==='string'&&r.evidence[k].trim().length>=8))}
ck(diff({a:'1'},{a:'2',b:'3'}).length===2,'selftest change/add');ck(diff({a:'1'},{}).length===1,'selftest removal');
ck(!reviewed({path:'a',from:'1',to:'2'},[]),'selftest unreviewed');
const changed=diff(base.files,current),bad=changed.filter(x=>!reviewed(x,reviews));ck(!bad.length,'Sem revisão visual por hash: '+JSON.stringify(bad));
ck(new Set(manifest.tokens.map(t=>t.css)).size===manifest.tokens.length,'tokens duplicados');
for(const t of manifest.tokens){ck(/^--[a-z0-9-]+$/.test(t.css),'nome');const m=fs.readFileSync(t.source,'utf8').match(new RegExp(t.css+'\\s*:\\s*([^;}]+)','i'));ck(m&&m[1].trim().toLowerCase()===t.value.toLowerCase(),'Token divergente '+t.css)}
const generated='/* Gerado do SDO e extensions.json. */\n:root{\n'+[...manifest.tokens.map(t=>[t.css,t.value]),...Object.entries(ext)].map(([k,v])=>'  '+k+':'+v+';').join('\n')+'\n}\n';
ck(fs.readFileSync('design-system/tokens.css','utf8')===generated,'CSS derivado divergente');
for(const p of ['design-system/components.css','motion-system/effects.css']){const css=fs.readFileSync(p,'utf8');ck(!/#[0-9a-f]{3,8}\b/i.test(css),'cor literal '+p);ck(!/@import|url\(/i.test(css),'dependência externa '+p)}
const areas=read('visual-audit/areas.json');for(const a of areas.areas)ck(fs.readFileSync(a.page,'utf8').includes('mo-identidade.css'),'identidade '+a.page);
const c=Object.fromEntries(manifest.tokens.map(t=>[t.css,t.value]));
function lum(h){const a=h.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*a[0]+.7152*a[1]+.0722*a[2]}
function contrast(a,b){const x=lum(c[a]),y=lum(c[b]);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
for(const a of ['--mo-ink','--mo-muted','--mo-warm','--green'])ck(contrast(a,'--mo-surface')>=4.5,'contraste '+a);
ck(contrast('--red','--mo-surface')>=3,'vermelho apenas não textual');
ck(contrast('--mo-ink','--sdo-error-bg')>=4.5,'texto de erro');
ck(contrast('--mo-recess','--mo-command')>=4.5,'comando');
console.log('SVO_GATE_PASS '+n+' checks; '+Object.keys(current).length+' arquivos monitorados; '+changed.length+' alteracoes. Nao certifica estetica.');