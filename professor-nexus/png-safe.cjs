'use strict';
// Narrow, bounded PNG-only decoder for the dry pilot. No JPEG, WebP, SVG, APNG, interlace, palette or 16-bit.
const z=require('node:zlib');
const sig=Buffer.from('89504e470d0a1a0a','hex'), MAX=10*1024*1024, PIXELS=8000000;
const crcTable=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);return i>>>0});
function crc(b){let c=0xffffffff;for(const x of b)c=(c>>>8)^crcTable[(c^x)&255];return (c^0xffffffff)>>>0}
function chunk(type,data){const t=Buffer.from(type),n=Buffer.alloc(4),c=Buffer.alloc(4);n.writeUInt32BE(data.length);c.writeUInt32BE(crc(Buffer.concat([t,data])));return Buffer.concat([n,t,data,c])}
function normalizePng(input){
 const bad=()=>{throw Error('INVALID_PNG')};
 if(!Buffer.isBuffer(input)||input.length<45||input.length>MAX||!input.subarray(0,8).equals(sig))bad();
 let p=8,h=null,w=0,height=0,channels=0,ended=false,closed=false,count=0;const data=[];
 while(p<input.length){
  if(++count>4096||p+12>input.length)bad();
  const n=input.readUInt32BE(p),type=input.toString('ascii',p+4,p+8),end=p+12+n;
  if(end>input.length||!/^[A-Za-z]{4}$/.test(type)||crc(input.subarray(p+4,p+8+n))!==input.readUInt32BE(p+8+n))bad();
  const b=input.subarray(p+8,p+8+n);
  if(!h&&type!=='IHDR')bad();
  if(type==='IHDR'){
   if(h||n!==13)bad();h=Buffer.from(b);w=b.readUInt32BE(0);height=b.readUInt32BE(4);channels=({0:1,2:3,4:2,6:4})[b[9]];
   if(!channels||b[8]!==8||b[10]||b[11]||b[12]||Math.min(w,height)<300||w*height>PIXELS)bad();
  }else if(type==='IDAT'){if(closed||n===0)bad();data.push(b)}
  else if(type==='IEND'){if(n||!data.length||end!==input.length)bad();ended=true}
  else {
   if(data.length)closed=true;
   // Strip only inert metadata. Reject transparency/color management, APNG and unknown chunks rather than alter interpretation.
   if(!['tEXt','zTXt','iTXt','eXIf','pHYs','tIME'].includes(type))bad();
  }
  p=end;if(ended)break;
 }
 if(!ended||!h)bad();
 const stride=w*channels+1,size=stride*height,packed=Buffer.concat(data);
 let result;try{result=z.inflateSync(packed,{maxOutputLength:size,info:true})}catch{bad()}
 if(result.buffer.length!==size||result.engine.bytesWritten!==packed.length)bad();
 for(let row=0;row<height;row++)if(result.buffer[row*stride]>4)bad();
 const out=Buffer.concat([sig,chunk('IHDR',h),chunk('IDAT',z.deflateSync(result.buffer,{level:6})),chunk('IEND',Buffer.alloc(0))]);
 if(out.length>MAX)bad();return {bytes:out,width:w,height,channels};
}
module.exports={normalizePng,chunk};
