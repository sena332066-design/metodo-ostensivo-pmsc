'use strict';
const zlib=require('node:zlib'),s=require('./aocp.cjs');
// Deterministic valid 320x320 PNG, no external packages, no real essay.
function crc(b){let c=0xffffffff;for(const v of b){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return(c^0xffffffff)>>>0}
function chunk(type,data){const t=Buffer.from(type),n=Buffer.alloc(4),c=Buffer.alloc(4);n.writeUInt32BE(data.length);c.writeUInt32BE(crc(Buffer.concat([t,data])));return Buffer.concat([n,t,data,c])}
const header=Buffer.alloc(13);header.writeUInt32BE(320,0);header.writeUInt32BE(320,4);header[8]=8;header[9]=2;
const bytes=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('IDAT',zlib.deflateSync(Buffer.alloc(320*(1+960),0))),chunk('IEND',Buffer.alloc(0))]);
const lines=Array.from({length:20},(_,i)=>({number:i+1,text:i===0?'Os problemas exige atenção.':'Linha sintética '+(i+1)+'.',uncertain:false}));
const transcript={confirmed:true,lines};
const proposal={rubricId:s.rubricId,rubricVersion:s.version,sourceHash:s.sourceHash,zeroReview:'none_simulated',ncCents:1600,content:['tema','coesao','coerencia','estrutura'].map(id=>({id,feedback:'Fixture de teste; sem avaliação humana.'})),errors:[{occurrence:'e1',category:'morfossintaxe',line:1,start:13,end:18,quote:'exige',reason:'Exemplo sintético de concordância.'}]};
function provider({bad=false}={}){return {mode:'fixture-only',preview:async()=>({bytes:Buffer.from(bytes),lines:structuredClone(lines)}),accepts:(hash,theme)=>hash===s.sha(bytes)&&/^SIMULAÇÃO [A-Z0-9 ]{1,40}$/.test(theme),evaluate:async (b,ctx)=>{if(s.sha(b)!==s.sha(bytes)||ctx.derivedRecordSha256!==s.sourceHash)throw Error('FIXTURE_MISMATCH');const p=structuredClone(proposal);if(bad)p.errors.push({...p.errors[0],occurrence:'e2'});return {transcript:structuredClone(transcript),proposal:p}}}}
module.exports={bytes,transcript,proposal,provider};
