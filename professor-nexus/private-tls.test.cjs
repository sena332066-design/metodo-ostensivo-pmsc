'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),https=require('node:https'),crypto=require('node:crypto'),{startPrivate}=require('./private-tls.cjs');
const dir=process.env.PN_TLS_DIR;if(!dir)throw Error('TLS_FIXTURE_REQUIRED');
const key=fs.readFileSync(dir+'/server.key'),cert=fs.readFileSync(dir+'/server.crt'),ca=fs.readFileSync(dir+'/ca.crt');
const actor=crypto.randomUUID(),sessionId=crypto.randomUUID(),repo={enabled:async()=>true,quota:async()=>({role:'admin',used:0})};
let n=0;const ck=(x,m)=>{a.ok(x,m);n++};
(async()=>{const host=await startPrivate({repo,verify:async t=>t==='fixture-token'?{id:actor,sessionId}:null,key,cert});
function call(options={}){return new Promise((resolve,reject)=>{const q=https.request(host.origin+'/v1/native/session',{ca,headers:{Authorization:'Bearer fixture-token'},...options},r=>{let data='';const protocol=r.socket.getProtocol();r.on('data',b=>data+=b);r.on('end',()=>resolve({status:r.statusCode,headers:r.headers,protocol,data:JSON.parse(data)}))});q.on('error',reject);q.end()})}
try{
 ck(host.server.address().address==='127.0.0.1','loopback only');
 const good=await call();ck(good.status===200&&good.data.simulation===true,'trusted TLS');ck(['TLSv1.2','TLSv1.3'].includes(good.protocol),'modern protocol');ck(good.headers['cache-control']==='no-store','private cache');
 ck((await call({headers:{}})).status===401,'no session');
 ck((await call({headers:{Authorization:'Bearer fixture-token',Origin:'https://wrong.invalid'}})).status===403,'origin rejection');
 ck((await call({headers:{Authorization:'Bearer fixture-token',Origin:host.origin}})).status===200,'same origin');
 await a.rejects(call({ca:undefined}));n++;
 await a.rejects(call({servername:'wrong.invalid'}));n++;
 await a.rejects(call({maxVersion:'TLSv1.1',minVersion:'TLSv1.1'}));n++;
 await a.rejects(startPrivate({repo,verify:()=>{},key:null,cert}));n++;
 console.log('PN_PRIVATE_TLS_PASS '+n+' checks: verified CA, hostname, TLS floor, loopback, auth, origin; simulation only');
}finally{await host.close()}})().catch(e=>{console.error(e);process.exitCode=1});
