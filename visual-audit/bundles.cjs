'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(p,'utf8'),bundle=paths=>'/* SVO gerado: fontes oficiais. Nao editar diretamente. */\n'+paths.map(p=>'/* '+p+' */\n'+read(p).trim()+'\n').join('\n');
let n=0;const ck=(v,m)=>{assert.ok(v,m);n++};
ck(read('mo-svo.css')===bundle(['design-system/tokens.css','design-system/components.css','motion-system/effects.css','design-system/interfaces.css']),'bundle');
ck(read('mo-svo-performance.css')===bundle(['design-system/performance.css']),'performance bundle');
for(const p of ['design-system/interfaces.css','design-system/performance.css'])ck(!/#[0-9a-f]{6,8}\b/i.test(read(p)),p+' cor fora de token');
for(const p of ['index','ostensivas','mapa','oro','gamificacao','nexus']){const h=read(p+'.html');ck(h.includes('data-svo-page="'+p+'"'),p);ck(h.includes('mo-svo.css?v='+ (p==='index'?'orv-comando':'svo-metricas')),p);ck(h.includes('mo-smo.js?v='+ (p==='index'?'orv-comando':'svo-integral')),p)}
ck(!read('ostensivas-grafico.js').includes("style.textContent="),'no inline style');
console.log('SVO_BUNDLES_PASS '+n+' checks');