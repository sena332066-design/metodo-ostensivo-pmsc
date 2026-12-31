'use strict';
// Private loopback-only fixture server. Never opens a listener on import. No remote deployment.
const {createServer}=require('./server.cjs'),fixture=require('./fixture.cjs'),gates=require('./release-gates.json');
async function startPrivate({repo,verify,key,cert,port=0}){
 if(gates.releaseAuthorized!==false||gates.openaiEnabled!==false||!Number.isInteger(port)||port<0||port>65535||!Buffer.isBuffer(key)||!Buffer.isBuffer(cert))throw Error('PRIVATE_CONFIG');
 const server=createServer({repo,verify,provider:fixture.provider(),simulation:true,tls:{key,cert}});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',()=>{server.removeListener('error',reject);resolve()})});
 return {server,origin:'https://127.0.0.1:'+server.address().port,close:()=>new Promise((r,j)=>server.close(e=>e?j(e):r()))};
}
module.exports={startPrivate};
