'use strict';
const fs=require('node:fs'),cp=require('node:child_process'),vm=require('node:vm'),assert=require('node:assert/strict'),z=require('node:zlib'),crypto=require('node:crypto');
const old='21131b1cdb182192b758b8486ccf2db86033c67e',historical='099170751b133730ea743320345ad8bbf531c6ba';
const manifest=JSON.parse(fs.readFileSync('tests/nc005-manifest.json','utf8'));
const load=(read)=>{const c=vm.createContext({window:{}});for(const p of ['mo-mic.js','mo-nc-core.js','mo-nc-catalog.js','mo-tac.js','mo-nc-long.js'])vm.runInContext(read(p).toString('utf8'),c);return c.window};
const before=load(p=>cp.execFileSync('git',['show',old+':'+p])),after=load(p=>fs.readFileSync(p)),orig=load(p=>cp.execFileSync('git',['show',historical+':'+p]));
let n=0;const ck=(b,m)=>{assert.ok(b,m);n++};const eq=(a,b,m)=>{assert.equal(JSON.stringify(a),JSON.stringify(b),m);n++};
eq(before.MO_NC_CATALOG,orig.MO_NC_CATALOG,'Catálogo histórico preservado');eq(before.MO_TAC.bank,orig.MO_TAC.bank,'TAC histórico preservado');
ck(Object.keys(after.MO_NC_CATALOG).length===270,'270 catálogo');ck(after.MO_TAC.bank.length===270,'270 TAC');
for(const [k,v] of Object.entries(before.MO_NC_CATALOG))eq(after.MO_NC_CATALOG[k],v,'Registro anterior');
for(let i=0;i<180;i++)eq(after.MO_TAC.bank[i],before.MO_TAC.bank[i],'TAC anterior');
const cat=after.MO_NC_CATALOG,tac=after.MO_TAC.bank.slice(180);ck(Object.keys(manifest).length===90,'Manifesto');ck(new Set(after.MO_TAC.bank.map(x=>x.id)).size===270,'IDs TAC únicos');ck(new Set(after.MO_TAC.bank.map(x=>x.source)).size===270,'Fontes TAC únicas');
for(const x of tac){const m=manifest[x.source],c=cat[x.source];ck(!!m&&m.fp===x.fp&&m.tac===x.id&&m.tac_gab===x.gab,'Vínculo manifest');ck(c.id==='#005'&&c.fp===x.fp&&c.d.length===5&&c.d.filter(Boolean).length===4,'Catálogo');ck(x.alts.length===4&&new Set(x.alts).size===4&&x.gab>=0&&x.gab<=3,'Alternativas');ck(x.v===1&&/^[0-9a-f]{16}$/.test(x.fp)&&/^[a-f0-9]{32}$/.test(m.qhash),'Versão/hash');ck(c.d.filter(Boolean).every(d=>d[0]==='mista'&&d[1].startsWith('Hipótese editorial:')),'Não inferir diagnóstico');}
const sizes=p=>{const raw=fs.readFileSync(p);return {raw:raw.length,gzip:z.gzipSync(raw,{level:9}).length,brotli:z.brotliCompressSync(raw).length}};
console.log('OCO_CATALOG_PASS '+JSON.stringify({entries:270,priorPreserved:180,checks:n,catalogSize:sizes('mo-nc-catalog.js'),tacSize:sizes('mo-tac.js')}));
console.log('NC005_CONTRACT_PASS '+n+' checks');