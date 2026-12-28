'use strict';
const fs=require('node:fs'),cp=require('node:child_process'),vm=require('node:vm'),assert=require('node:assert/strict'),z=require('node:zlib'),crypto=require('node:crypto');
const base='099170751b133730ea743320345ad8bbf531c6ba',file='mo-nc-catalog.js';
const a=cp.execFileSync('git',['show',base+':'+file]),b=fs.readFileSync(file);
const evalCat=buf=>{const c=vm.createContext({window:{}});vm.runInContext(buf.toString('utf8'),c);return JSON.stringify(c.window.MO_NC_CATALOG)};
assert.equal(evalCat(a),evalCat(b));assert.equal(Object.keys(JSON.parse(evalCat(b))).length,180);
const size=x=>({raw:x.length,gzip:z.gzipSync(x,{level:9}).length,brotli:z.brotliCompressSync(x,{params:{[z.constants.BROTLI_PARAM_QUALITY]:11}}).length});const before=size(a),after=size(b);assert.ok(after.raw<before.raw);const tac=fs.readFileSync('mo-tac.js');assert.deepEqual(tac,cp.execFileSync('git',['show',base+':mo-tac.js']));console.log('OCO_CATALOG_PASS '+JSON.stringify({entries:180,dataSha256:crypto.createHash('sha256').update(evalCat(b)).digest('hex'),before,after,tacUnchanged:true}));
