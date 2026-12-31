'use strict';
// USD in millionths, integer arithmetic; price table is hypothetical fixture, never live billing.
function reserveCost(stages){
 if(!Array.isArray(stages)||stages.length!==2)throw Error('TWO_STAGES_REQUIRED');
 let cost=0n;for(const s of stages){
  for(const k of ['inputTokens','outputTokens','inputMicrousdPerMillion','outputMicrousdPerMillion'])if(!Number.isSafeInteger(s[k])||s[k]<0)throw Error('INVALID_BUDGET');
  if(s.inputTokens<1||s.outputTokens<1)throw Error('INVALID_BUDGET');
  const n=BigInt(s.inputTokens)*BigInt(s.inputMicrousdPerMillion)+BigInt(s.outputTokens)*BigInt(s.outputMicrousdPerMillion);
  cost+=(n+999999n)/1000000n;
 }
 if(cost<1n||cost>5000000n)throw Error('PILOT_CAP');
 return Number(cost);
}
module.exports={reserveCost};
