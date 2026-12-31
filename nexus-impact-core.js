/* R82-IMPACT-1: read-only routing. No legal decision or curricular mutation. */
(function(root){
'use strict';
const sources=['DC-02','N82-LCP','N82-BOPM','N82-STJ-SUMULAS'];
const ranges=[['#016','1','21'],['#015','22','40'],['#074','50','76'],['#073','90','90'],['#073','105','109-C']];
const idPattern=/^#\d{3}$/;
const fingerprint=/^[0-9a-f]{64}$/;
const kinds=['NOVO_REGISTRO','AUSENTE_NA_CAPTURA_REVISAR','CANCELAMENTO_INDICADO_REVISAR','CONTEUDO_ALTERADO_REVISAR'];
function parts(s){const m=/^(\d+)(?:-([A-Z]))?$/.exec(s);return m?[Number(m[1]),m[2]?m[2].charCodeAt(0)-64:0]:null}
function compare(a,b){const x=parts(a),y=parts(b);if(!x||!y)throw Error('artigo inválido');return x[0]-y[0]||x[1]-y[1]}
function unique(a){return [...new Set(a)].sort()}
function classify(row,map){
 const {source,key,fingerprint:fp,branch,mark}=row;
 if(!sources.includes(source)||typeof key!=='string'||!fingerprint.test(fp||''))throw Error('referência inválida');
 let ids=[],level='SEM_VINCULO_IDENTIFICADO',reason='Sem regra curricular específica; não significa ausência de relevância.';
 if(source==='DC-02'){
  if(key.startsWith('ART:')&&parts(key.slice(4))){ids=unique(ranges.filter(x=>compare(key.slice(4),x[1])>=0&&compare(key.slice(4),x[2])<=0).map(x=>x[0]));if(ids.length){level='RECORTE_DIRETO';reason='Artigo dentro do recorte oficial do ID; conferir redação, vigência e efeito jurídico.'}}
  else if(['DOCUMENTO_INTEGRAL','META','ADCT'].includes(key)){level='CONTEXTO_DOCUMENTAL';reason='Contexto global da CE/SC; não replicar como alerta de todos os artigos.'}
 }else if(source==='N82-LCP'&&key==='documento'){ids=['#054'];level='CANDIDATO_TEMATICO';reason='Contravenções no recorte de teoria do crime; documento integral, sem localização de artigo.'}
 else if(source==='N82-BOPM'&&/^(BOPM|BEPM)\/\d{4}\/\d{4}$/.test(key)){ids=['#065'];level='CANDIDATO_INDICE';reason='Índice de boletim; conteúdo do RPAD ainda precisa ser localizado e verificado.'}
 else if(source==='N82-STJ-SUMULAS'&&/^[1-9]\d{0,3}$/.test(key)){
  const known=map.specific[key];const broad=branch==='DIREITO PENAL'?['#165']:branch==='DIREITO PROCESSUAL PENAL'?['#123']:[];
  if(known&&known.fingerprint===fp){ids=unique([...known.ids,...broad]);level='CANDIDATO_ESPECIFICO';reason='Triagem temática individual do verbete na referência identificada pelo hash; exige revisão jurídica.'}
  else if(broad.length){ids=broad;level='CANDIDATO_TEMATICO';reason='Ramo declarado pelo STJ; vínculo específico não aferido para este hash.'}
  else if(known){level='REAVALIAR_VINCULO';reason='Texto difere da referência catalogada; reavaliar o vínculo específico, sem herdá-lo automaticamente.'}
  if(mark==='CANCELADA_EXPLICITA'){level='HISTORICO_CANCELAMENTO';reason='Marca explícita de cancelamento no documento; vínculo apenas histórico, não orientação vigente.'}
 }
 return {source,key,ids,level,reason,mark:mark||null};
}
function validate(map,data){
 if(!map||map.version!=='R82-IMPACT-1'||map.inventory?.length!==179||!Array.isArray(map.baseline)||map.baseline.length!==913||!map.specific)throw Error('inventário incompleto');
 const ids=new Set(map.inventory.map(x=>x.id));if(ids.size!==179||Array.from({length:179},(_,i)=>'#'+String(i+1).padStart(3,'0')).some(id=>!ids.has(id)))throw Error('IDs divergentes');
 for(const x of map.inventory)if(!idPattern.test(x.id)||typeof x.assunto!=='string'||!Array.isArray(x.direct)||!Array.isArray(x.candidate))throw Error('registro curricular');
 for(const [k,v] of Object.entries(map.specific))if(!/^[1-9]\d{0,3}$/.test(k)||!fingerprint.test(v.fingerprint)||!Array.isArray(v.ids)||v.ids.some(id=>!ids.has(id)))throw Error('regra STJ inválida');
 if(!data||data.scope!=='R82_FOUR_SOURCES_READ_ONLY'||!Array.isArray(data.sources)||data.sources.length!==4||new Set(data.sources.map(x=>x.source)).size!==4||data.sources.some(x=>!sources.includes(x.source))||!Array.isArray(data.records)||!Array.isArray(data.events)||data.events.length>100||!Number.isInteger(data.event_total)||data.event_total<data.events.length)throw Error('resposta incompleta');
 const keys=new Set();for(const x of data.records){const k=x.source+':'+x.key;if(keys.has(k))throw Error('registro duplicado');keys.add(k);if(!data.sources.some(s=>s.source===x.source&&s.valid&&fingerprint.test(s.valid.hash)))throw Error('sem referência válida')}
 const events=new Set();for(const e of data.events){const k=[e.source,e.run_key,e.key].join(':');if(events.has(k)||!sources.includes(e.source)||!kinds.includes(e.kind)||!/^\d{1,20}-\d{1,6}$/.test(e.run_key||'')||!Number.isFinite(Date.parse(e.captured_at))||(!e.before_fp&&!e.after_fp)||[e.before_fp,e.after_fp].some(x=>x&&!fingerprint.test(x)))throw Error('evento inválido');events.add(k)}
 return ids;
}
function analyze(map,data,now=Date.now()){
 validate(map,data);
 const references=data.records.map(x=>classify(x,map));
 const events=data.events.map(e=>{
 const before=e.before_fp?classify({source:e.source,key:e.key,fingerprint:e.before_fp,branch:e.before_branch,mark:e.before_mark},map):null;
 const after=e.after_fp?classify({source:e.source,key:e.key,fingerprint:e.after_fp,branch:e.after_branch,mark:e.after_mark},map):null;
 const ids=unique([...(before?.ids||[]),...(after?.ids||[])]);
 return {source:e.source,run_key:e.run_key,key:e.key,kind:e.kind,captured_at:e.captured_at,ids,level:ids.length?'REVISAR_POSSIVEL_IMPACTO':'REVISAR_SEM_ID_DEFINIDO',before,after};
 });
 const sourceStates=data.sources.map(x=>({source:x.source,state:!x.latest?'SEM_COLETA':x.latest.status==='FALHA'?'FALHA':!x.valid||!Number.isFinite(Date.parse(x.valid.captured_at))||Date.parse(x.valid.captured_at)>now+300000?'NAO_AFERIDO':now-Date.parse(x.valid.captured_at)>36*3600000?'ATRASADA':'REFERENCIA_DISPONIVEL'}));
 const perId=map.inventory.map(x=>({...x,references:references.filter(y=>y.ids.includes(x.id)),events:events.filter(y=>y.ids.includes(x.id))}));
 return {references,events,sourceStates,perId,eventTotal:data.event_total,mapped:references.filter(x=>x.ids.length).length,linkedIds:perId.filter(x=>x.references.length).length,unlinked:references.filter(x=>!x.ids.length).length,history:references.filter(x=>x.level==='HISTORICO_CANCELAMENTO').length};
}
const api={classify,analyze,compare,ranges,sources};if(typeof module==='object'&&module.exports)module.exports=api;else root.MO_NEXUS_IMPACT=api;
})(typeof window==='object'?window:globalThis);
