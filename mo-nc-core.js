/* MIC V3 — foundation. Observed actions, never inferred psychological causes. */
(function(g){'use strict';
const limit=32, valid=j=>Number.isInteger(j)&&j>=0&&j<=4;
function fingerprint(q){let h=14695981039346656037n;for(const c of JSON.stringify([q.subject,q.tipo,q.n,q.stem,q.alts,q.gab,q.tag,q.art])){h^=BigInt(c.codePointAt(0));h=BigInt.asUintN(64,h*1099511628211n)}return h.toString(16).padStart(16,'0')}
function start(){return {i:null,last:null,sw:0,clear:0,cut:0,restore:0,mask:0,seq:'',overflow:false}}
function add(t,ch){if(t.seq.length<limit)t.seq+=ch;else t.overflow=true}
function inc(t,k){if(t[k]<9999)t[k]++;else t.overflow=true}
function mark(t,j){if(j===null){inc(t,'clear');add(t,'x');return}if(!valid(j))return;if(t.i===null)t.i=j;if(t.last!==null&&t.last!==j)inc(t,'sw');t.last=j;add(t,'ABCDE'[j])}
function strike(t,j,on){if(!valid(j))return;if(on){inc(t,'cut');t.mask|=1<<j;add(t,'abcde'[j])}else{inc(t,'restore');add(t,'01234'[j])}}
function snapshot(t,q){if(!t||!valid(t.i)||!valid(q.gab))return null;return {i:t.i,io:t.i===q.gab,sw:t.sw,c:t.clear,ct:t.cut,rs:t.restore,cm:!!(t.mask&(1<<q.gab)),seq:t.seq,o:t.overflow,fp:fingerprint(q)}}
function evidence(row){const x=g.MO_MIC.decode(row.belief),b=x?.b;if(!x||x.e!==1||!b||!valid(b.i)||typeof b.io!=='boolean'||typeof b.cm!=='boolean'||typeof b.o!=='boolean'||!['sw','c','ct','rs'].every(k=>Number.isInteger(b[k])&&b[k]>=0&&b[k]<=9999)||typeof b.seq!=='string'||b.seq.length>limit||!/^[ABCDEabcde0-4x]*$/.test(b.seq)||!(/^[a-f0-9]{16}$/.test(b.fp)))return null;return b}
function summarize(rows,catalog={}){
 const primary=rows.filter(a=>!a.retest),retest=rows.filter(a=>a.retest),mic=primary.filter(a=>g.MO_MIC.decode(a.belief)?.f==='p'),v3=primary.filter(a=>evidence(a)),a=g.MO_MIC.aggregate(mic),conf={high:{n:0,bad:0},low:{n:0,good:0}},moves={n:0,changed:0,good:0,bad:0,neutral:0,cut:0,cutCorrect:0},traps={},coverage={n:0,wrong:0,cataloguedWrong:0},targets=new Map();
 for(const row of mic){const x=g.MO_MIC.decode(row.belief);if(x.c>=4){conf.high.n++;conf.high.bad+=+!row.ok}if(x.c<=2){conf.low.n++;conf.low.good+=+row.ok}if(!row.ok||row.diag==='Acerto frágil'){let z=targets.get(row.subject);if(!z)targets.set(row.subject,z={id:row.subject,n:0,last:'',action:''});z.n++;if(String(row.created_at)>=z.last){z.last=String(row.created_at);z.action=g.MO_MIC.action(row)||'Investigar em novo item'}}}
 for(const row of v3){const b=evidence(row);moves.n++;if(b.sw>0){moves.changed++;if(!b.io&&row.ok)moves.good++;else if(b.io&&!row.ok)moves.bad++;else moves.neutral++}if(b.ct>0){moves.cut++;if(b.cm)moves.cutCorrect++}const cat=catalog[row.question_id];if(!row.ok)coverage.wrong++;if(cat&&cat.fp===b.fp){coverage.n++;const d=cat.d[row.chosen];if(!row.ok&&d){coverage.cataloguedWrong++;traps[d[0]]=(traps[d[0]]||0)+1}}}
 return {primary:primary.length,correct:primary.filter(a=>a.ok).length,legacy:primary.length-mic.length,mic:mic.length,v3:v3.length,a,conf,moves,traps,coverage,retest:{n:retest.length,a:retest.filter(x=>x.ok).length},targets:[...targets.values()].sort((x,y)=>y.n-x.n||y.last.localeCompare(x.last))}}
g.MO_NC={start,mark,strike,snapshot,evidence,summarize,fingerprint};
})(typeof window==='undefined'?globalThis:window);
