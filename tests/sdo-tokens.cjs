'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const m=JSON.parse(read('saneamento/SDO_TOKENS.json'));
assert.equal(m.tokens.length,36);assert.equal(new Set(m.tokens.map(t=>t.css)).size,36);
let n=0;
for(const t of m.tokens){const sources=[t.source,'mo-cognitive-flow.css','mo-identidade.css','oq-feedback.css'];const src=[...new Set(sources)].map(read).join('\n');const re=new RegExp(t.css+'\\s*:\\s*([^;}]*)');const v=src.match(re)?.[1]?.trim();assert.equal(v?.toUpperCase(),t.value.toUpperCase(),t.name);n++;}
for(const t of m.tokens.slice(0,29).filter(t=>t.css.startsWith('--sdo-'))){assert.ok((read('mo-cognitive-flow.css')+read('oq-feedback.css')).includes('var('+t.css+','),t.name);n++;}
console.log('SDO_TOKEN_PASS '+n+' checks');
