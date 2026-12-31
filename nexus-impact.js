/* Nexus R82 impact: presentation only, owner metadata, lazy read. */
(function(){
'use strict';
const root=document.getElementById('nxImpactBody'),details=document.getElementById('nxImpactDetails'),client=window.MO_SESSION_CLIENT,C=window.MO_CONFIG,core=window.MO_NEXUS_IMPACT;
if(!root||!details||!client||!C||!core)return;
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=String(txt);return n};
const names={'DC-02':'CE/SC','N82-LCP':'LCP','N82-BOPM':'Boletins PMSC','N82-STJ-SUMULAS':'Súmulas STJ'};
const states={SEM_COLETA:'Sem coleta',FALHA:'Falha na última coleta',NAO_AFERIDO:'Não aferida',ATRASADA:'Referência atrasada',REFERENCIA_DISPONIVEL:'Referência disponível'};
const labels={RECORTE_DIRETO:'Recorte direto',CANDIDATO_ESPECIFICO:'Candidato específico',CANDIDATO_TEMATICO:'Candidato temático',CANDIDATO_INDICE:'Índice — verificar conteúdo',HISTORICO_CANCELAMENTO:'Histórico de cancelamento',CONTEXTO_DOCUMENTAL:'Contexto documental',SEM_VINCULO_IDENTIFICADO:'Sem vínculo identificado',REAVALIAR_VINCULO:'Reavaliar vínculo'};
const categories={NAO_JURIDICO:'Não jurídico',VINCULO_PROGRAMADO:'Vínculo normativo cadastrado no inventário anterior',REFERENCIA_SEM_COLETA:'Referência anterior sem coleta programada',CANDIDATO_INDIRETO:'Vínculo indireto candidato',JURISPRUDENCIA_PROPRIA:'Jurisprudência própria'};
const kinds={NOVO_REGISTRO:'Novo registro',AUSENTE_NA_CAPTURA_REVISAR:'Ausente na captura — conferir',CANCELAMENTO_INDICADO_REVISAR:'Cancelamento indicado — conferir',CONTEUDO_ALTERADO_REVISAR:'Conteúdo alterado — conferir'};
let busy=false,selected='#015',map=null;
function render(result){
 const title=el('p','nx-mu',result.perId.length+' IDs avaliados · '+result.references.length+' referências · '+result.linkedIds+' IDs com vínculo R82 (direto, candidato ou histórico).');
 const info=el('p','nx-mu',result.mapped+' referências com vínculo · '+result.unlinked+' sem vínculo identificado · '+result.history+' com indicação de cancelamento. Vínculo não equivale a vigência ou impacto confirmado.');
 const state=el('p','nx-mu',result.sourceStates.map(x=>names[x.source]+': '+states[x.state]).join(' · '));
 const label=el('label','nx-impact-label','Consultar ID');label.htmlFor='nxImpactSelect';
 const select=el('select','nx-impact-select');select.id='nxImpactSelect';for(const x of result.perId){const opt=el('option','',x.id+' — '+x.assunto);opt.value=x.id;select.append(opt)}select.value=selected;
 const body=el('div','nx-impact-id'),events=el('div','nx-impact-id');
 function paint(){
 selected=select.value;const x=result.perId.find(v=>v.id===selected);if(!x)return;
 body.replaceChildren(el('strong','',x.id+' — '+x.assunto),el('p','nx-mu',categories[x.category]||x.category),el('p','nx-mu','Inventário anterior: '+([...(x.direct||[]),...(x.candidate||[])].filter((v,i,a)=>a.indexOf(v)===i).join(', ')||'sem vínculo normativo')+'. Não certifica coleta vigente.'));
 body.append(el('p','nx-mu',x.references.length+' referências R82 · '+x.events.length+' diferenças na amostra recente.'));
 if(!x.references.length)body.append(el('p','nx-mu',x.category==='NAO_JURIDICO'?'Fora do escopo normativo.':'Sem vínculo específico nesta memória complementar; outras fontes ou revisão manual podem ser necessárias.'));
 else{const grouped={};for(const a of x.references){const k=a.source+' | '+a.level;(grouped[k]??=[]).push(a.key)}
 for(const [k,v] of Object.entries(grouped)){const [source,level]=k.split(' | ');const d=el('details','nx-impact-group'),summary=el('summary','',names[source]+' — '+(labels[level]||level)+' ('+v.length+')');d.append(summary,el('p','nx-mu',v.join(', ')));body.append(d)}}
 }
 select.addEventListener('change',paint);paint();
 events.append(el('strong','','Diferenças documentais registradas — '+result.eventTotal));
 if(!result.eventTotal)events.append(el('p','nx-mu','Ainda não há diferenças registradas nesta memória. A referência inicial não prova ausência de alterações jurídicas.'));
 else{events.append(el('p','nx-mu','Exibindo até 100 diferenças mais recentes. Não é fila de revisão confirmada; conferir cada fonte.'));
 for(const e of result.events){const d=el('details','nx-impact-group'),s=el('summary','',names[e.source]+' · '+e.key+' · '+(kinds[e.kind]||e.kind));d.append(s,el('p','nx-mu','IDs para conferência: '+(e.ids.join(', ')||'nenhum definido')+'. Registro '+e.run_key));events.append(d)}}
 root.replaceChildren(title,info,state,label,select,body,events,el('p','nx-mu','Nenhuma aula, questão, índice de desempenho ou alerta jurídico é alterado por este painel.'));
}
async function load(){if(busy||document.hidden||!details.open)return;busy=true;try{
 const s=await client.auth.getSession(),t=s.data?.session?.access_token;if(s.error||!t)throw Error('Sessão');
 const res=await Promise.all([map?Promise.resolve(map):fetch('nexus-sentinel/integral-impact-map.json?v=r82impact1',{cache:'no-store',signal:AbortSignal.timeout(15000)}).then(r=>{if(!r.ok)throw Error('Mapa');return r.json()}),fetch(new URL('/rest/v1/rpc/nexus_r82_impact',C.url),{headers:{apikey:C.publishableKey,Authorization:'Bearer '+t},cache:'no-store',signal:AbortSignal.timeout(15000)}).then(r=>{if(!r.ok)throw Error('Consulta');return r.json()})]);map=res[0];render(core.analyze(map,res[1]));
 }catch{root.replaceChildren(el('p','nx-info-problem','Impacto não aferido. Não significa ausência de alterações.'))}finally{busy=false}}
details.addEventListener('toggle',()=>{if(details.open)load()});if(details.open)load();
window.addEventListener('online',load);document.addEventListener('visibilitychange',load);
})();
