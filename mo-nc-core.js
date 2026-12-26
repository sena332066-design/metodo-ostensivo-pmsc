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

// Triangulação: compara observações, relato e hipótese editorial; não prova causa.
const behaviorOptions={regra:'Recordei uma regra ou requisito',releitura:'Reinterpretei o enunciado',comparacao:'Comparei melhor as alternativas',inseguranca:'Hesitei sem obter nova evidência',engano:'Corrigi um toque ou marcação',indeterminado:'Não consigo identificar',skip:'Prefiro não detalhar'};
const causeFamily={confusao:['conceito','generalizacao'],crenca:['conceito','requisito','efeito','tempo','quantitativa','generalizacao','causalidade'],detalhe:['requisito','tempo','quantitativa'],parcial:['requisito','efeito','tempo','quantitativa'],aplicacao:['requisito','efeito','causalidade'],comando:['comando_ou_regra']};
const detailFamily={conceito:'conceito',regra:'requisito',excecao:'requisito',tempo:'tempo',quant:'quantitativa',efeito:'efeito',comando:'comando_ou_regra'};
const stateLabels={indeterminado:'Indeterminado',declarado:'Declarado',observado:'Comportamento observado',convergente:'Evidências compatíveis',divergente:'Requer investigação'};
function triangulate(row,catalog={}){
 const x=g.MO_MIC.decode(row.belief),b=evidence(row);
 if(!x||x.f!=='p'||row.retest||!Object.hasOwn(row.ok?g.MO_MIC.hits:g.MO_MIC.errors,x.p))return null;
 const c=catalog[row.question_id],d=!row.ok&&b&&c?.fp===b.fp&&valid(row.chosen)?c.d[row.chosen]:null;
 const declared=x.p!=='incerto'&&x.p!=='outro',events=[],notes=[];
 if(b?.sw>0)events.push('Mudança de alternativa observada');
 if(b?.cm)events.push('Alternativa correta eliminada durante a resolução');
 const behavior=Object.hasOwn(behaviorOptions,x.t)&&x.t!=='skip'?behaviorOptions[x.t]:null;
 let status=declared?'declarado':'indeterminado';
 if(!row.ok&&b){
   const reported=[x.p,x.s];
   if(reported.includes('troca')){if(b.sw>0){status='observado';notes.push('A mudança declarada foi registrada; o motivo continua autorrelatado.')}else{status='divergente';notes.push('Mudança declarada não consta da captura; pode ter ocorrido mentalmente.')}} 
   if(reported.includes('eliminacao')&&b.cm){if(status!=='divergente')status='observado';notes.push('A eliminação da correta foi registrada; o fundamento não foi aferido.')}
   if(d&&!['assertivas','comando_ou_regra','mista'].includes(d[0])){
      const detail=detailFamily[x.d],match=detail===d[0]||reported.some(k=>(causeFamily[k]||[]).includes(d[0]));
      if(match&&status!=='divergente'){status='convergente';notes.push('O relato é compatível com a hipótese editorial do distrator; exige contraste independente.')}
      else if(detail&&detail!==d[0]){status='divergente';notes.push('O detalhe declarado difere da família editorial; não exclui causas simultâneas.')}
   }
 }
 return {status,label:stateLabels[status],declared:g.MO_MIC.label(row),events,behavior,hypothesis:d?{family:d[0],text:d[1],ambiguous:['assertivas','comando_ou_regra','mista'].includes(d[0])}:null,notes,needsTac:!row.ok&&status==='divergente'||!row.ok&&x.c>=4||row.ok&&row.diag==='Acerto frágil'};
}

function summarize(rows,catalog={}){
 const primary=rows.filter(a=>!a.retest),retest=rows.filter(a=>a.retest),mic=primary.filter(a=>g.MO_MIC.decode(a.belief)?.f==='p'),v3=primary.filter(a=>evidence(a)),a=g.MO_MIC.aggregate(mic),conf={high:{n:0,bad:0},low:{n:0,good:0}},moves={n:0,changed:0,good:0,bad:0,neutral:0,cut:0,cutCorrect:0},traps={},coverage={n:0,wrong:0,cataloguedWrong:0},targets=new Map();
 for(const row of mic){const x=g.MO_MIC.decode(row.belief);if(x.c>=4){conf.high.n++;conf.high.bad+=+!row.ok}if(x.c<=2){conf.low.n++;conf.low.good+=+row.ok}if(!row.ok||row.diag==='Acerto frágil'){let z=targets.get(row.subject);if(!z)targets.set(row.subject,z={id:row.subject,n:0,last:'',action:''});z.n++;if(String(row.created_at)>=z.last){z.last=String(row.created_at);z.action=g.MO_MIC.action(row)||'Investigar em novo item'}}}
 for(const row of v3){const b=evidence(row);moves.n++;if(b.sw>0){moves.changed++;if(!b.io&&row.ok)moves.good++;else if(b.io&&!row.ok)moves.bad++;else moves.neutral++}if(b.ct>0){moves.cut++;if(b.cm)moves.cutCorrect++}const cat=catalog[row.question_id];if(!row.ok)coverage.wrong++;if(cat&&cat.fp===b.fp){coverage.n++;const d=cat.d[row.chosen];if(!row.ok&&d){coverage.cataloguedWrong++;traps[d[0]]=(traps[d[0]]||0)+1}}}
 const triRows=mic.map(row=>({row,t:triangulate(row,catalog)})).filter(x=>x.t),triCounts={};for(const x of triRows)triCounts[x.t.label]=(triCounts[x.t.label]||0)+1;
 return {triCounts,triRows,primary:primary.length,correct:primary.filter(a=>a.ok).length,legacy:primary.length-mic.length,mic:mic.length,v3:v3.length,a,conf,moves,traps,coverage,retest:{n:retest.length,a:retest.filter(x=>x.ok).length},targets:[...targets.values()].sort((x,y)=>y.n-x.n||y.last.localeCompare(x.last))}}
g.MO_NC={start,mark,strike,snapshot,evidence,summarize,fingerprint,triangulate,behaviorOptions};
})(typeof window==='undefined'?globalThis:window);
