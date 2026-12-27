/* Central de Comando: fila real, progresso de registros e alertas persistentes. */
(function(){
'use strict';
const $=id=>document.getElementById(id), C=window.MO_CONFIG, PAGE=20;
let loading=false,acting=false,tab='pending',page=0,timer,available=false,lastJob=null,seq=0,notice='',noticeUntil=0;
let openAlerts=new Set(),clockTimer;
function duration(ms){const s=Math.max(0,Math.floor(ms/1000));return Math.floor(s/60)+"min "+String(s%60).padStart(2,"0")+"s"}
function timing(j,now){if(!j)return "";if(["complete","partial"].includes(j.estado)){const q=Date.parse(j.solicitado_em),a=Date.parse(j.iniciado_em),z=Date.parse(j.concluido_em);return [q,a,z].every(Number.isFinite)&&q<=a&&a<=z?"Fila: "+duration(a-q)+" · Coleta: "+duration(z-a)+" · Total: "+duration(z-q):""}if(!["queued","running"].includes(j.estado))return "";const start=Date.parse(j.estado==="queued"?j.solicitado_em:j.iniciado_em);if(!Number.isFinite(start)||start>now+30000)return "Tempo não confirmado.";if(j.estado==="running")return "Em execução há "+duration(now-start);const step=900000,offset=420000,first=Math.ceil((start-offset)/step)*step+offset,next=(Math.floor((now-offset)/step)+1)*step+offset;const clock=new Intl.DateTimeFormat("pt-BR",{hour:"2-digit",minute:"2-digit",timeZone:"America/Sao_Paulo",hour12:false}).format(new Date(next));return "Na fila há "+duration(now-start)+" · Checagem prevista "+clock+" (agendamento, não garantia de início)"+(now>=first?" · Horário sujeito a atraso.":".")}
function updateClock(){clearTimeout(clockTimer);const node=$('nxScanTime');if(!node)return;const value=timing(lastJob,Date.now());node.hidden=!value;node.textContent=value;if(value&&value!=='Tempo não confirmado.'&&lastJob&&['queued','running'].includes(lastJob.estado)&&!document.hidden)clockTimer=setTimeout(updateClock,1000);}

const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=String(txt);return e};
const nxClient=window.MO_SESSION_CLIENT||(window.MO_SESSION_CLIENT=window.supabase.createClient(window.MO_CONFIG.url,window.MO_CONFIG.publishableKey,{auth:{detectSessionInUrl:false}}));
async function token(){try{const r=await nxClient.auth.getSession();return r.error?null:r.data.session?.access_token||null}catch{return null}}
function date(s){if(!s)return '—';const d=new Date(s);return Number.isFinite(+d)?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(d):'—'}
function replace(id,...nodes){$(id).replaceChildren(...nodes)}
function msg(id,s){replace(id,el('p','nx-mu',s))}
function status(s,kind,label,scan='idle'){document.querySelector('.nx-state span').textContent=s;$('nxAndroid').setAttribute('data-health',kind);$('nxAndroid').setAttribute('data-scan',scan);$('nxAndroidStatus').textContent=label}
async function api(path,params={},body,exact=false){
 const t=await token();if(!t)throw Error('Entre no painel para usar o Nexus.');
 const u=new URL('/rest/v1/'+path,C.url);Object.entries(params).forEach(([k,v])=>u.searchParams.set(k,v));
 const headers={apikey:C.publishableKey,Authorization:'Bearer '+t};
 if(exact)headers.Prefer='count=exact';
 if(body!==undefined){headers['Content-Type']='application/json';if(!path.startsWith('rpc/'))headers.Prefer='return=minimal'}
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
 try{const r=await fetch(u,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:controller.signal});
 if(!r.ok){const e=Error('Comunicação indisponível ('+r.status+')');e.status=r.status;throw e}
 if(body!==undefined&&!path.startsWith('rpc/'))return null;
 const data=await r.json();if(body!==undefined)return data;
 if(!Array.isArray(data))throw Error('Resposta inválida');
 let total=data.length;if(exact){const m=(r.headers.get('content-range')||'').match(/\/(\d+)$/);if(!m)throw Error('Contagem indisponível');total=Number(m[1]);if(total<data.length)throw Error('Contagem inválida')}
 return {rows:data,total};
 }finally{clearTimeout(timeout)}
}
function source(url){try{const u=new URL(url);if(u.protocol!=='https:')throw Error();const a=el('a','nx-chip','Fonte oficial');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a}catch{return el('span','nx-mu','Fonte indisponível')}}
function health(r){if(r.estado_auto==='FALHA')return 'Falha na última coleta';if(!r.ultima_auto||!r.ultima_valida)return 'Coleta pendente';const age=(Date.now()-Date.parse(r.ultima_auto))/3600000;return Number.isFinite(age)&&age>=-1&&age<=36&&['BASELINE','SEM_ALTERACAO','POSSIVEL_ALTERACAO'].includes(r.estado_auto)?'ok':'Coleta atrasada ou data inconsistente'}
function validJob(j){return !j||(['queued','running','complete','partial','expired'].includes(j.estado)&&Number.isInteger(j.total)&&j.total===31&&['processadas','validas','falhas','alteracoes'].every(k=>Number.isInteger(j[k])&&j[k]>=0&&j[k]<=j.total)&&j.validas+j.falhas===j.processadas&&j.alteracoes<=j.validas&&(j.estado!=='complete'||j.validas===j.total)&&(j.estado!=='queued'||j.processadas===0))}
function renderInfo(rows,j,pending){
 const problems=rows.filter(r=>health(r)!=='ok');
 const latest=rows.map(r=>r.ultima_valida).filter(Boolean).sort((a,b)=>Date.parse(b)-Date.parse(a))[0];
 const nodes=[el('p','nx-mu','Última consulta válida de norma: '+date(latest)),el('p','nx-mu',(rows.length-problems.length)+'/'+rows.length+' normas com coleta válida recente · '+pending+' alertas textuais pendentes')];
 if(problems.length){const box=el('details','nx-info-problem');box.append(el('summary','',problems.length+' fontes precisam de atenção'));for(const r of problems)box.append(el('p','',r.titulo+' — '+health(r)));nodes.push(box)}
 if(j&&j.estado==='partial')nodes.push(el('p','nx-info-problem',j.validas+'/'+j.total+' fontes válidas na última varredura.'));
 replace('nxInfo',...nodes);
}
function renderJob(j,pending,fresh){
 lastJob=j;available=true;updateClock();
 const state=j&&j.estado,active=state==='queued'||state==='running';
 $('nxScan').disabled=acting;$('nxScan').querySelector('span').textContent=active?'Acompanhar varredura':'Iniciar varredura';
 $('nxProgress').hidden=state!=='running';$('nxReconnect').hidden=true;
 if(j){$('nxProgressBar').max=j.total;$('nxProgressBar').value=j.processadas;$('nxProgressText').textContent=j.processadas+'/'+j.total+' fontes consultadas'}
 let msgText=state==='queued'?'Varredura solicitada. Aguardando início da coleta.':state==='running'?'Varredura em execução.':state==='partial'?'Varredura parcial. Algumas fontes precisam de atenção.':state==='expired'?'Varredura não confirmada. Você pode tentar novamente.':state==='complete'?(j.alteracoes?j.alteracoes+' possíveis alterações detectadas.':'Nenhuma alteração textual detectada na última varredura.'):'Pronto para varredura.';
 if(notice&&Date.now()<noticeUntil&&state!=='running')msgText=notice;
 $('nxScanMessage').textContent=msgText;
 const kind=pending?'alert':state==='partial'||state==='expired'||fresh<31?'attention':'ok';
 status(msgText,kind,state==='queued'?'NA FILA':state==='running'?'COLETA REAL':pending?'ALERTAS PENDENTES':kind==='attention'?'VERIFICAR COLETAS':'VIGILÂNCIA OPERACIONAL',state==='running'?'running':'idle');
}
function renderAlerts(rows,total){
 const root=$('nxList');root.replaceChildren();
 if(!total){root.append(el('div','nx-empty',tab==='pending'?'Nenhuma alteração textual pendente. Projetos e vetos aparecem no radar legislativo.':'Nenhum alerta conferido.'))}
 for(const r of rows){
  const card=el('details','nx-alert-card'+(r.conferido_em?' reviewed':''));card.open=openAlerts.has(r.consulta);card.ontoggle=()=>{if(card.open)openAlerts.add(r.consulta);else openAlerts.delete(r.consulta)};
  card.append(el('summary','',r.titulo+' · '+date(r.criado_em)),el('p','nx-mu',r.conferido_em?'Conferido em '+date(r.conferido_em):'Possível alteração textual — validação jurídica necessária.'));
  const dif=r.diferencas||{},items=Array.isArray(dif.artigos)?dif.artigos:[];
  if(dif.escopo==='documento_integral'){card.append(el('p','','IDs potencialmente afetados: '+((dif.ids||[]).join(', ')||'A verificar')),el('p','nx-mu','Primeiro trecho diferente · antes'),el('div','nx-before',dif.trecho_anterior||'—'),el('p','nx-mu','Depois'),el('div','nx-after',dif.trecho_atual||'—'))}
  for(const a of items){card.append(el('p','','Art. '+a.artigo+' · '+((a.ids||[]).join(', ')||'ID a verificar')),el('p','nx-mu','Antes'),el('div','nx-before',a.antes==null?'Não presente':a.antes),el('p','nx-mu','Depois'),el('div','nx-after',a.depois==null?'Não presente':a.depois))}
  if(!items.length&&dif.escopo!=='documento_integral')card.append(el('p','','Conferir diferenças na fonte oficial.'));
  if(dif.metadados_alterados||dif.anexos_alterados)card.append(el('p','','Metadados ou anexos alterados.'));
  const actions=el('div','nx-alert-actions');actions.append(source(r.fonte));
  if(!r.conferido_em){const btn=el('button','nx-btn','Marcar como conferido');btn.type='button';btn.disabled=acting;btn.onclick=()=>ack(r.consulta,btn);actions.append(btn)}
  card.append(actions);root.append(card);
 }
 $('nxPages').hidden=total<=PAGE;$('nxPrev').disabled=page===0;$('nxNext').disabled=(page+1)*PAGE>=total;$('nxPageText').textContent=total?Math.min(page*PAGE+1,total)+'–'+Math.min((page+1)*PAGE,total)+' de '+total:'—';
}
function unavailable(message){
 available=false;lastJob=null;updateClock();$('nxScan').disabled=false;$('nxScan').querySelector('span').textContent='Tentar novamente';$('nxProgress').hidden=true;$('nxReconnect').hidden=true;$('nxScanMessage').textContent=message;status(message,'unknown','ESTADO NÃO AFERIDO');$('nxAlertCount').textContent='—';$('nxAlertCount').hidden=true;$('nxAlertTabs').hidden=true;msg('nxInfo','Última consulta não confirmada.');msg('nxList','Alertas não aferidos.');$('nxPages').hidden=true;
}
async function load(){
 if(loading||acting)return;const ticket=++seq;loading=true;clearTimeout(timer);
 try{
  const chosen=tab,offset=page*PAGE, filter=chosen==='pending'?'is.null':'not.is.null',other=chosen==='pending'?'not.is.null':'is.null';
  const [sources,jobs,alerts,otherAlerts]=await Promise.all([
   api('nexus_status_geral',{select:'cod,titulo,ultima_valida,ultima_auto,estado_auto',programada:'eq.true',order:'cod'},undefined,true),
   api('nexus_varredura_status',{select:'*',order:'solicitado_em.desc',limit:'1'}),
   api('nexus_alertas_painel',{select:'*',conferido_em:filter,order:'criado_em.desc,consulta.desc',limit:String(PAGE),offset:String(offset)},undefined,true),
   api('nexus_alertas_painel',{select:'consulta',conferido_em:other,limit:'1'},undefined,true)
  ]);
  if(ticket!==seq||acting)return;
  if(sources.total!==31||sources.rows.length!==31||!validJob(jobs.rows[0]))throw Error('Dados incompletos ou acesso não autorizado.');
  if(chosen!==tab||offset!==page*PAGE){loading=false;return load()}
  if(page>0&&offset>=alerts.total){page=Math.max(0,Math.ceil(alerts.total/PAGE)-1);loading=false;return load()}
  const pending=tab==='pending'?alerts.total:otherAlerts.total,reviewed=tab==='reviewed'?alerts.total:otherAlerts.total;
  $('nxAlertCount').textContent=pending+' pendentes';$('nxAlertCount').hidden=!pending;$('nxAlertTabs').hidden=!reviewed;$('nxPending').textContent='Pendentes ('+pending+')';$('nxReviewed').textContent='Conferidos ('+reviewed+')';
  renderInfo(sources.rows,jobs.rows[0],pending);renderJob(jobs.rows[0],pending,sources.rows.filter(r=>health(r)==='ok').length);renderAlerts(alerts.rows,alerts.total);
 }catch(e){if(ticket===seq&&!acting){const authenticated=await token();if(ticket===seq&&!acting)unavailable(authenticated?'Conexão indisponível. Toque para tentar novamente.':'Entre na sua conta para usar o Nexus.')}}
 finally{if(ticket===seq){loading=false;clearTimeout(timer);if(!acting&&!document.hidden)timer=setTimeout(load,lastJob&&['queued','running'].includes(lastJob.estado)?10000:30000)}}
}
async function dispatchQueued(id){
 if(!id)return 'Solicitação registrada. Aguardando executor.';
 const t=await token();if(!t)return 'Fila preservada. Entre novamente para acionar o executor.';
 const ctl=new AbortController(),to=setTimeout(()=>ctl.abort(),20000);
 try{
  const r=await fetch(new URL('/functions/v1/nexus-dispatch',C.url),{method:'POST',headers:{apikey:C.publishableKey,Authorization:'Bearer '+t,'Content-Type':'application/json'},body:JSON.stringify({id}),signal:ctl.signal,cache:'no-store'});
  if(!r.ok)throw Error('dispatch');
  const v=await r.json(),messages={aceito:'GitHub recebeu o acionamento. Aguardando início real.',ja_aceito:'Acionamento já recebido pelo GitHub. Aguardando início real.',credencial_pendente:'Solicitação na fila. Acionamento direto aguarda configuração; agendamento de reserva ativo.',aguardar:'Acionamento já tentado. Fila preservada; aguardando executor.',nao_pendente:'Verificando situação atual da varredura.',falhou:'GitHub não aceitou o acionamento. Agendamento de reserva ativo.',incerto:'Acionamento não confirmado. Fila preservada.'};
  return messages[v.estado]||'Fila preservada; agendamento de reserva ativo.';
 }catch{return 'Acionamento direto não confirmado. Agendamento de reserva ativo.'}finally{clearTimeout(to)}
}
async function requestScan(){
 if(acting)return;
 // Reconectar é uma consulta, não uma autorização para iniciar nova coleta.
 if(!available){await load();return;}
 if(available&&lastJob&&lastJob.estado==='running'){await load();return;}
 // A leitura em curso não pode descartar nem sobrescrever uma ação do usuário.
 ++seq;loading=false;clearTimeout(timer);acting=true;$('nxScan').disabled=true;
 $('nxScanMessage').textContent='Registrando solicitação…';notice='';noticeUntil=0;
 try{
  const r=available&&lastJob&&lastJob.estado==='queued'?{resultado:'existente',id:lastJob.id,estado:'queued'}:await api('rpc/nexus_solicitar_varredura',{},{});
  if(!r||!['aceita','existente','intervalo'].includes(r.resultado))throw Error('Resposta inválida');
  if(r.resultado==='intervalo')notice='Nova varredura disponível às '+date(r.liberado_em)+'.';
  else if(r.estado==='running')notice='Varredura em execução.';
  else{$('nxScanMessage').textContent='Solicitação registrada. Acionando executor…';notice=await dispatchQueued(r.id);}
  noticeUntil=Date.now()+30000;$('nxScanMessage').textContent=notice;
 }catch(e){notice=e.status===401||e.status===403?'Sessão inválida. Entre novamente.':'Solicitação não confirmada. Verificando a fila.';noticeUntil=Date.now()+30000;$('nxScanMessage').textContent=notice}
 finally{acting=false;$('nxScan').disabled=false;await load()}
}
async function ack(key,button){
 if(acting||!available)return;++seq;loading=false;clearTimeout(timer);acting=true;button.disabled=true;
 try{await api('nexus_alertas_conferidos',{},{consulta:key})}
 catch(e){if(e.status!==409){button.textContent='Não confirmado · tentar novamente';button.disabled=false;acting=false;timer=setTimeout(load,10000);return}}
 finally{acting=false}
 await load()
}
function selectTab(t){tab=t;page=0;$('nxPending').setAttribute('aria-pressed',String(t==='pending'));$('nxReviewed').setAttribute('aria-pressed',String(t==='reviewed'));load()}
$('nxScan').onclick=requestScan;$('nxReconnect').onclick=load;$('nxPending').onclick=()=>selectTab('pending');$('nxReviewed').onclick=()=>selectTab('reviewed');$('nxPrev').onclick=()=>{if(page>0){page--;load()}};$('nxNext').onclick=()=>{page++;load()};
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(timer);clearTimeout(clockTimer)}else{updateClock();load()}});window.addEventListener('online',load);load();
})();