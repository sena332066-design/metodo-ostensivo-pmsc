'use strict';
// Protocol preparation only. No empirical scores, OCR, or human judgements supplied.
const assert=require('node:assert/strict');
const thresholds=Object.freeze({minValidation:100,minNearCutoff:30,maxMae:1,maxAbsBias:.5,maxClassificationError:.05,maxNearCutoffError:.1,maxCriticalOcrError:.02});
function evaluate(rows,{synthetic=true}={}){
 if(!Array.isArray(rows))throw Error('ROWS_REQUIRED');
 const ids=new Set();let sum=0,abs=0,mis=0,near=0,nearMis=0,critical=0,chars=0;
 for(const r of rows){
  if(!r||typeof r.id!=='string'||!r.id||ids.has(r.id)||r.split!=='holdout'||typeof r.adjudicated!=='boolean'||!r.adjudicated||![r.human,r.model].every(x=>Number.isFinite(x)&&x>=0&&x<=20)||!Number.isSafeInteger(r.criticalOcrErrors)||!Number.isSafeInteger(r.referenceChars)||r.referenceChars<=0||r.criticalOcrErrors<0||r.criticalOcrErrors>r.referenceChars)throw Error('INVALID_ROW');
  ids.add(r.id);const d=r.model-r.human,m=(r.model>=10)!==(r.human>=10);sum+=d;abs+=Math.abs(d);mis+=Number(m);if(Math.abs(r.human-10)<=2){near++;nearMis+=Number(m)}critical+=r.criticalOcrErrors;chars+=r.referenceChars;
 }
 const n=rows.length,m={n,near,mae:n?abs/n:null,bias:n?sum/n:null,classificationError:n?mis/n:null,nearCutoffError:near?nearMis/near:null,criticalOcrError:chars?critical/chars:null};
 const numericalGate=n>=thresholds.minValidation&&near>=thresholds.minNearCutoff&&m.mae<=thresholds.maxMae&&Math.abs(m.bias)<=thresholds.maxAbsBias&&m.classificationError<=thresholds.maxClassificationError&&m.nearCutoffError<=thresholds.maxNearCutoffError&&m.criticalOcrError<=thresholds.maxCriticalOcrError;
 return {synthetic,metrics:m,numericalGate,releaseAuthorized:false,reason:synthetic?'SYNTHETIC_ONLY':'HUMAN_AND_LEGAL_REVIEW_REQUIRED'};
}
module.exports={evaluate,thresholds};
