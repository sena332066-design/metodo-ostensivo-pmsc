/* R82: memória adicional, separada da varredura de normas. Leitura exclusiva. */
(function(){
'use strict';
const labels={'DC-02':'Constituição Estadual de SC','N82-LCP':'Lei das Contravenções Penais','N82-BOPM':'Boletins PMSC — índice recente','N82-STJ-SUMULAS':'Súmulas STJ'};
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=String(txt);return n};
const stamp=s=>Number.isFinite(Date.parse(s))?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(s)):'—';
function describe(s,now=Date.now()){
 const l=s.latest,v=s.valid;
 if(!l)return {state:'Aguardando primeira coleta',warn:true};
 if(l.status==='FALHA')return {state:'Falha na última coleta',warn:true};
 if(!v||!Number.isInteger(v.count)||v.count<1||!Number.isFinite(Date.parse(v.captured_at))||Date.parse(v.captured_at)>now+300000)return {state:'Memória não aferida',warn:true};
 if(now-Date.parse(v.captured_at)>36*3600000)return {state:'Última coleta válida há mais de 36 h',warn:true};
 const names={BASELINE:'Referência inicial registrada',SEM_ALTERACAO:'Sem alteração no recurso comparado',POSSIVEL_ALTERACAO:'Possível alteração — conferir'};
 return {state:names[l.status]||'Estado não aferido',warn:!names[l.status]||l.status==='POSSIVEL_ALTERACAO'};
}
if(typeof module==='object'&&module.exports){module.exports={describe,labels};return}
const root=document.getElementById('nxIntegralBody'),client=window.MO_SESSION_CLIENT,C=window.MO_CONFIG;if(!root||!client||!C)return;
let busy=false;
function render(data){
 if(!data||!Array.isArray(data.sources)||data.sources.length!==4||new Set(data.sources.map(s=>s.source)).size!==4||data.sources.some(s=>!Object.hasOwn(labels,s.source)))throw Error('Resposta incompleta');
 const nodes=[];
 for(const s of data.sources){const d=describe(s),box=el('div','nx-r82-row');box.append(el('strong','',labels[s.source]),el('p','nx-juris-state'+(d.warn?' warn':''),d.state));
 if(s.valid&&Number.isInteger(s.valid.count)&&s.valid.count>0)box.append(el('p','nx-mu',s.valid.count+' registros documentais · Última válida: '+stamp(s.valid.captured_at)));
 if(s.latest?.status==='FALHA')box.append(el('p','nx-mu','Tentativa: '+stamp(s.latest.captured_at)+'. Última referência válida preservada, se existente.'));
 if(s.latest?.status==='POSSIVEL_ALTERACAO'&&Number.isInteger(s.latest.changes))box.append(el('p','nx-mu',s.latest.changes+' diferenças documentais a conferir.'));
 nodes.push(box);}
 nodes.push(el('p','nx-mu','Coleta complementar separada da varredura manual. Boletins: apenas índice recente; alterações e cancelamentos exigem conferência jurídica. STF, CNMP e CONTRAN ainda não cobertos por esta memória. Nenhuma aula é alterada automaticamente.'));
 root.replaceChildren(...nodes);
}
async function load(){if(busy||document.hidden)return;busy=true;try{const s=await client.auth.getSession(),t=s.data?.session?.access_token;if(s.error||!t)throw Error('Sessão');const r=await fetch(new URL('/rest/v1/rpc/nexus_r82_panel',C.url),{headers:{apikey:C.publishableKey,Authorization:'Bearer '+t},cache:'no-store',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Consulta');render(await r.json())}catch{root.replaceChildren(el('p','nx-info-problem','Memória complementar não aferida. Não significa ausência de alterações.'))}finally{busy=false}}
const details=document.getElementById('nxIntegralDetails');if(details){details.addEventListener('toggle',()=>{if(details.open)load()});if(details.open)load();window.addEventListener('online',()=>{if(details.open)load()});document.addEventListener('visibilitychange',()=>{if(details.open&&!document.hidden)load()})}
})();
