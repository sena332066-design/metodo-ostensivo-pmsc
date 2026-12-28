/* Nexus: jurisprudencia separada da varredura textual. Somente leitura. */
(function(){
'use strict';
const root=document.getElementById('nxJurisBody'),client=window.MO_SESSION_CLIENT,C=window.MO_CONFIG;if(!root||!client||!C)return;
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=String(txt);return n};
const stamp=s=>Number.isFinite(Date.parse(s))?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(s)):'—';
const labels={INCLUIDO:'Incluído na fonte',REMOVIDO_DA_FONTE:'Removido da fonte',ALTERADO:'Registro alterado'};
let busy=false,sig='',open=new Set();
function render(d){
 if(!d||!Array.isArray(d.changes)||!Number.isInteger(d.changes_total)||d.changes_total<d.changes.length)throw Error('Dados incompletos');
 const l=d.latest,v=d.valid;if(!l||!v||!Number.isInteger(d.groups)||!Number.isInteger(d.rows)||!Number.isInteger(d.mapped)||d.mapped>d.groups||d.groups<=0||d.rows<d.groups)throw Error('Memória não aferida');
 const age=(Date.now()-Date.parse(v.finished_at))/3600000,runAge=(Date.now()-Date.parse(l.started_at))/60000;
 let state,kind='ok';
 if(l.status==='FALHA'){state='Falha na última tentativa';kind='warn'}
 else if(l.status==='RUNNING'){state=Number.isFinite(runAge)&&runAge>=-1&&runAge<=15?'Coleta em andamento':'Coleta não concluída';kind='warn'}
 else if(!['BASELINE','SEM_ALTERACAO','POSSIVEL_ALTERACAO'].includes(l.status)){state='Estado não aferido';kind='warn'}
 else if(!Number.isFinite(age)||age< -1||age>36){state='Vigilância atrasada';kind='warn'}
 else state=l.status==='BASELINE'?'Referência inicial registrada':l.status==='POSSIVEL_ALTERACAO'?'Possível alteração detectada':'Sem alteração no recurso comparado';
 const signature=JSON.stringify([d,state]);if(sig===signature)return;sig=signature;
 const n=[el('p','nx-juris-state '+kind,state),el('p','nx-mu','STJ · Precedentes qualificados · Última coleta válida: '+stamp(v.finished_at)),el('p','nx-mu',d.groups+' grupos · '+d.rows+' linhas · '+d.mapped+' com IDs candidatos')];
 if(kind==='warn')n.push(el('p','nx-mu','Última tentativa: '+stamp(l.started_at)+'. A ausência de coleta não indica ausência de mudanças.'));
 n.push(el('p','nx-mu',d.changes_total+' alterações documentais registradas no histórico.'));
 for(const c of d.changes){
  const key=c.run_key+':'+c.precedent_key,box=el('details','nx-radar-card');box.open=open.has(key);box.ontoggle=()=>{if(box.open)open.add(key);else open.delete(key)};
  box.append(el('summary','',labels[c.change_kind]||'Alteração a conferir'),el('p','nx-mu',[c.tipo,c.numero,'Registro '+c.precedent_key,stamp(c.completed_at)].filter(Boolean).join(' · ')),el('p','','IDs candidatos: '+((Array.isArray(c.candidate_ids)?c.candidate_ids:[]).join(', ')||'A classificar')));
  if(c.antes)box.append(el('p','nx-mu','Tese anterior · trecho'),el('div','nx-before',c.antes));
  if(c.depois)box.append(el('p','nx-mu','Tese atual · trecho'),el('div','nx-after',c.depois));
  box.append(el('p','nx-mu','Conferência jurídica necessária. Remoção da fonte não significa cancelamento.'));n.push(box);
 }
 if(d.changes_total>d.changes.length)n.push(el('p','nx-mu','Exibindo as '+d.changes.length+' alterações mais recentes.'));
 const a=el('a','nx-chip','Fonte oficial STJ');a.href='https://dadosabertos.web.stj.jus.br/dataset/precedentes-qualificados';a.target='_blank';a.rel='noopener noreferrer';n.push(a,el('p','nx-mu','Escopo: CSV STJ. Súmulas integrais, STF e STM pendentes. A varredura manual de normas não inclui este coletor. Nenhuma aula é alterada automaticamente.'));
 root.replaceChildren(...n);
}
async function load(){
 if(busy||document.hidden)return;busy=true;
 try{const s=await client.auth.getSession(),t=s.data?.session?.access_token;if(s.error||!t)throw Error('Sessão indisponível');
 const r=await fetch(new URL('/rest/v1/rpc/nexus_juris_painel',C.url),{headers:{apikey:C.publishableKey,Authorization:'Bearer '+t},cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('Consulta indisponível');render(await r.json());
 }catch{sig='';root.replaceChildren(el('p','nx-info-problem','Jurisprudência não aferida. Não significa ausência de alterações.'))}finally{busy=false}
}
load();setInterval(load,60000);document.addEventListener('visibilitychange',load);window.addEventListener('online',load);
})();
