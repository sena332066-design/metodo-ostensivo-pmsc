'use strict';
const o=require('./openai.disabled.cjs'),s=require('./aocp.cjs');
const keys=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const need=(v,m)=>{if(!v)throw Error(m)};
const str=(x,n)=>typeof x==='string'&&x.trim()&&x.length<=n;
function transcriptResponse(response){
 const x=o.parseCompleted(response);
 need(keys(x,['lines'])&&Array.isArray(x.lines)&&x.lines.length>0&&x.lines.length<=30,'INVALID_TRANSCRIPT');
 for(const [i,l] of x.lines.entries())need(keys(l,['number','text','uncertain'])&&l.number===i+1&&typeof l.text==='string'&&l.text.length<=1500&&typeof l.uncertain==='boolean'&&(l.uncertain||l.text.trim()),'INVALID_LINE');
 return {confirmed:false,lines:x.lines.map(l=>({...l})),requiresReview:true};
}
function evaluationResponse(response,confirmed){
 const x=o.parseCompleted(response);
 need(keys(x,['ncCents','zeroReview','content','errors'])&&Number.isSafeInteger(x.ncCents)&&x.ncCents>=0&&x.ncCents<=2000&&['none','manual_review'].includes(x.zeroReview)&&Array.isArray(x.content)&&x.content.length===4&&Array.isArray(x.errors)&&x.errors.length<=500,'INVALID_EVALUATION');
 for(const c of x.content)need(keys(c,['id','feedback'])&&str(c.feedback,1800),'INVALID_CONTENT');
 for(const e of x.errors)need(keys(e,['occurrence','category','line','start','end','quote','reason'])&&str(e.reason,1800)&&str(e.quote,1500),'INVALID_ERROR');
 need(x.zeroReview==='none','MANUAL_ZERO_REVIEW_REQUIRED');
 // Explicitly synthetic report; never authorize real correction based on this function.
 return s.audit(confirmed,{...x,rubricId:s.rubricId,rubricVersion:s.version,sourceHash:s.sourceHash,zeroReview:'none_simulated'});
}
module.exports={transcriptResponse,evaluationResponse};
