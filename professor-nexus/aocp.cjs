'use strict';
const {createHash}=require('node:crypto'),core=require('./core.cjs'),source=require('./sources/pmsc-dec03.json');
const sha=x=>createHash('sha256').update(x).digest('hex');
const requireOk=(v,m)=>{if(!v)throw Error(m)};
const rubricId='pmsc-002-2026-dec03-sim',version=1;
const sourceHash=sha(JSON.stringify(source));
const ids=['tema','coesao','coerencia','estrutura'];
function context(){
 requireOk(source.status==='verified_official_item11'&&source.liveApproved===false,'SOURCE_STATE');
 return {id:rubricId,version,sourceId:source.id,derivedRecordSha256:sourceHash,sourceStatus:source.status,max:20,criteria:source.criteria.slice()};
}
function audit(t,proposal){
 const map=core.transcript(t);requireOk(map.size<=30&&[...map.values()].every(x=>x.trim()),'LINE_REVIEW_REQUIRED');
 requireOk(proposal&&proposal.rubricId===rubricId&&proposal.rubricVersion===version&&proposal.sourceHash===sourceHash,'RUBRIC_MISMATCH');
 requireOk(proposal.zeroReview==='none_simulated','MANUAL_ZERO_REVIEW_REQUIRED');
 requireOk(Number.isSafeInteger(proposal.ncCents)&&proposal.ncCents>=0&&proposal.ncCents<=2000,'INVALID_NC');
 requireOk(Array.isArray(proposal.content)&&proposal.content.length===4,'INVALID_CONTENT');
 const seenContent=new Set();for(const c of proposal.content){requireOk(ids.includes(c.id)&&!seenContent.has(c.id)&&typeof c.feedback==='string'&&c.feedback.trim()&&c.feedback.length<=1800,'INVALID_CONTENT');seenContent.add(c.id)}
 requireOk(Array.isArray(proposal.errors)&&proposal.errors.length<=500,'INVALID_ERRORS');
 const seen=new Set(),ranges=new Map();
 for(const e of proposal.errors){
  const line=map.get(e.line);requireOk(typeof line==='string'&&Number.isInteger(e.start)&&Number.isInteger(e.end)&&e.start>=0&&e.end>e.start&&e.end<=line.length&&line.slice(e.start,e.end)===e.quote,'UNSUPPORTED_EVIDENCE');
  requireOk(source.errorCategories.includes(e.category)&&typeof e.reason==='string'&&e.reason.trim()&&e.reason.length<=1800&&typeof e.occurrence==='string'&&/^[a-z0-9_-]{1,80}$/i.test(e.occurrence)&&!seen.has(e.occurrence),'INVALID_OCCURRENCE');
  const rr=ranges.get(e.line)||[];requireOk(!rr.some(([a,b])=>e.start<b&&e.end>a),'DUPLICATE_OR_OVERLAP');rr.push([e.start,e.end]);ranges.set(e.line,rr);seen.add(e.occurrence);
 }
 const tl=map.size,ne=proposal.errors.length,short=Math.max(0,20-tl);
 // Exact rational in hundredths; no provider total or invented per-criterion weight.
 const numerator=Math.max(0,(proposal.ncCents-20*short)*tl-100*ne);
 const denominator=100*tl, total=numerator/denominator;
 return {kind:'estimate',simulation:true,official:false,rubricId,rubricVersion:version,max:20,total,nc:proposal.ncCents/100,ne,tl,missingLinePenalty:short*.2,exact:{numerator,denominator},display:total.toFixed(2),thresholdRaw: numerator>=10*denominator,criteria:proposal.content.map(({id,feedback})=>({id,feedback})),errors:proposal.errors.map(({occurrence,category,line,start,end,quote,reason})=>({occurrence,category,line,start,end,quote,reason})),source:context(),warning:'SIMULAÇÃO — regra documental de 03/12/2026; NC não calibrada; arredondamento apenas visual; não é nota oficial.'};
}
function evolution(reports){
 const vals=reports.filter(r=>r?.simulation===true&&r.rubricId===rubricId&&r.rubricVersion===version&&r.max===20&&Number.isFinite(r.total)&&r.total>=0&&r.total<=20).map(r=>r.total);
 return {simulation:true,sample:vals.length,values:vals,delta:vals.length>1?vals.at(-1)-vals[0]:null};
}
module.exports={audit,context,evolution,rubricId,version,sourceHash,sha};
