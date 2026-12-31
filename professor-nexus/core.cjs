'use strict';
// Contracts and deterministic validation. No network, provider or billing credential.
const crypto=require('node:crypto');
const need=(v,m)=>{if(!v)throw new Error(m)};
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(v);
const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const integer=(n,max=1e9)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
function rubric(r,sources){
 need(r?.approved===true&&id(r.id)&&Number.isSafeInteger(r.version)&&r.version>0&&text(r.board,100)&&text(r.edict,180),'rubrica não homologada');
 need(Array.isArray(sources)&&sources.length>0&&sources.length<=200,'fontes ausentes');
 const sm=new Map();for(const s of sources){need(id(s.id)&&digest(s.sha256)&&s.approved===true&&text(s.locator,300)&&!sm.has(s.id),'fonte inválida');sm.set(s.id,s)}
 need(Array.isArray(r.criteria)&&r.criteria.length>0&&r.criteria.length<=40,'critérios ausentes');
 const cm=new Map();let max=0;
 for(const c of r.criteria){need(id(c.id)&&integer(c.max,100000)&&c.max>0&&sm.has(c.sourceId)&&!cm.has(c.id),'critério inválido');cm.set(c.id,c);max+=c.max}
 need(max===r.max&&integer(max,1000000),'escala divergente');return {cm,sm,max};
}
// M01: browser preview is not OCR. Verified transcript is a separate server contract.
function transcript(t){
 need(t?.confirmed===true&&Array.isArray(t.lines)&&t.lines.length>0&&t.lines.length<=120,'transcrição não confirmada');
 const m=new Map();for(const l of t.lines){need(Number.isSafeInteger(l.number)&&l.number===m.size+1&&typeof l.text==='string'&&l.text.length<=1500&&l.uncertain===false,'linha ilegível ou fora de sequência');m.set(l.number,l.text)}
 need([...m.values()].join('').trim().length>0,'transcrição vazia');return m;
}
// M02: only explicitly approved, versioned sources supplied by trusted repository.
function sourceContext(r,sources){const {sm}=rubric(r,sources);return [...sm.values()].map(({id,sha256,locator})=>({id,sha256,locator}))}
// M03/M04: score via criterion max minus individually identified deductions.
function audit(r,sources,t,report){
 const {cm,sm,max}=rubric(r,sources),lines=transcript(t);
 need(report?.rubricId===r.id&&report.rubricVersion===r.version&&Array.isArray(report.criteria)&&report.criteria.length===cm.size,'rubrica ou cobertura divergente');
 let total=0;const seen=new Set(),rows=new Set(),occurrences=new Set(),details=[];
 for(const row of report.criteria){
   const c=cm.get(row.id);need(c&&!rows.has(row.id)&&Array.isArray(row.deductions)&&row.deductions.length<=500&&text(row.feedback,4000),'critério repetido ou inválido');rows.add(row.id);
   let removed=0;
   for(const d of row.deductions){
     need(id(d.occurrence)&&id(d.category)&&integer(d.points,c.max)&&d.points>0&&sm.has(d.sourceId)&&text(d.reason,1800),'desconto inválido');
     need(d.sourceId===c.sourceId,'fonte não autorizada para critério');
     const line=lines.get(d.line);need(typeof line==='string'&&integer(d.start,line.length)&&integer(d.end,line.length)&&d.end>d.start&&line.slice(d.start,d.end)===d.quote,'trecho não comprovado');
     const key=[d.line,d.start,d.end,d.category].join(':');
     need(!seen.has(key)&&!occurrences.has(d.occurrence),'desconto duplicado');seen.add(key);occurrences.add(d.occurrence);
     removed+=d.points;details.push({criterionId:row.id,category:d.category,line:d.line,start:d.start,end:d.end,quote:d.quote,sourceId:d.sourceId,reason:d.reason,points:d.points});
   }
   need(removed<=c.max&&row.score===c.max-removed,'nota incompatível com descontos');total+=row.score;
 }
 need(total===report.total&&integer(total,max),'total divergente');
 return {kind:'estimate',rubricId:r.id,rubricVersion:r.version,max,total,criteria:report.criteria.map(x=>({id:x.id,score:x.score,feedback:x.feedback})),deductions:details,sources:sourceContext(r,sources)};
}
// M05: compare only same rubric/version/scale and never infer mastery from a single sample.
function evolution(reports){
 need(Array.isArray(reports)&&reports.length<=10000,'histórico inválido');const groups=new Map();
 for(const x of reports){need(x?.kind==='estimate'&&id(x.rubricId)&&integer(x.rubricVersion)&&x.rubricVersion>0&&integer(x.max)&&x.max>0&&integer(x.total,x.max),'relatório inválido');const k=[x.rubricId,x.rubricVersion,x.max].join(':');const g=groups.get(k)||[];g.push(x.total);groups.set(k,g)}
 return [...groups].map(([key,values])=>({key,sample:values.length,values,delta:values.length>1?values.at(-1)-values[0]:null}));
}
// M06: server-side fingerprint, not user-supplied. No live provider.
function fingerprint({imageSha,rubricId,rubricVersion,theme}){need(digest(imageSha)&&id(rubricId)&&integer(rubricVersion)&&rubricVersion>0&&text(theme,300),'entrada inválida');return crypto.createHash('sha256').update(JSON.stringify([imageSha,rubricId,rubricVersion,theme.trim()])).digest('hex')}
function candidateProvider(){throw new Error('PROVIDER_DISABLED')}
module.exports={rubric,transcript,sourceContext,audit,evolution,fingerprint,candidateProvider};
