/* Sentinel 1.0: somente leitura. Não realiza coleta externa nem altera a legislação. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const C=window.MO_CONFIG, BASE=window.MO_BASE||[];
const DISC='Legislação Institucional';
const PANELS=['nxList','nxHistory','nxNorm','nxCov'];
let seq=0;
function el(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=String(txt);return e}
function clear(id){const b=$(id);b.replaceChildren();return b}
function msg(id,s){clear(id).append(el('div','nx-empty',s))}
function token(){
 try{
  const host=new URL(C.url).hostname.split('.')[0];
  const v=JSON.parse(localStorage.getItem('sb-'+host+'-auth-token')||'null');
  const s=v&&(v.currentSession||v);
  return s&&typeof s.access_token==='string'&&s.access_token?s.access_token:null;
 }catch(e){return null}
}
function date(s){if(!s)return '—';const d=new Date(s);return Number.isNaN(d.getTime())?'—':new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'medium',timeZone:'America/Sao_Paulo'}).format(d)}
function source(url,label){try{const u=new URL(url);if(u.protocol!=='https:')throw Error();const a=el('a','nx-chip',label);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a}catch{return el('span','nx-off','Link indisponível')}}
async function read(table,params,t,count=false){
 const u=new URL('/rest/v1/'+table,C.url);
 Object.entries(params).forEach(([k,v])=>u.searchParams.set(k,v));
 const headers={apikey:C.publishableKey,Authorization:'Bearer '+t};
 if(count)headers.Prefer='count=exact';
 const r=await fetch(u,{method:'GET',headers,cache:'no-store'});
 if(!r.ok)throw Error('Leitura não autorizada ou indisponível ('+r.status+')');
 const rows=await r.json();if(!Array.isArray(rows))throw Error('Resposta inválida');
 let total=rows.length;
 if(count){const m=(r.headers.get('content-range')||'').match(/\/(\d+)$/);if(!m)throw Error('Contagem indisponível');total=Number(m[1]);if(total<rows.length)throw Error('Contagem inconsistente')}
 return {rows,total};
}
function logs(lines){const b=clear('nxLog');lines.forEach(s=>b.append(el('div','',s)))}
function state(s){document.querySelector('.nx-state span').textContent=s}
function androidHealth(kind,label){$('nxAndroid').setAttribute('data-health',kind);$('nxAndroidStatus').textContent=label}
function gauge(id,n,d){const b=$(id);b.textContent=n===null?'—':n+'/'+d;const a=b.parentNode.querySelector('circle.a');if(a)a.style.setProperty('--o',String(n===null||!d?113.1:113.1*(1-Math.min(1,n/d))))}
function stats(defs){const b=clear('nxStats');defs.forEach(([name,value,cls])=>{const c=el('div','nx-st '+(cls||''));c.append(el('label','',name),el('strong','',value));b.append(c)})}
function reset(s){state(s);androidHealth('unknown','ESTADO NÃO AFERIDO');$('nxHistorySummary').textContent='Histórico real · Não aferido';$('nxNormSummary').textContent='Todas as disciplinas · Não aferido';$('nxSchedule').textContent='—';gauge('nxCovered',null,0);gauge('nxPrincipal',null,0);stats([['Versões','—'],['Consultas','—'],['Alertas reais','—'],['Última consulta válida','—']]);PANELS.forEach(id=>msg(id,s));logs([s,'Coletas diárias programadas; estado não aferido.'])}
function autoHealth(r){
 if(!r.ultima_auto)return 'unknown';
 const age=(Date.now()-Date.parse(r.ultima_auto))/3600000;
 if(!Number.isFinite(age)||age < -1||r.estado_auto==='FALHA')return 'attention';
 if(age>36)return 'stale';
 return ['BASELINE','SEM_ALTERACAO','POSSIVEL_ALTERACAO'].includes(r.estado_auto)?'ok':'attention';
}
function catalog(rows){
 const b=clear('nxNorm'),groups=['principal','ligada','historica'];
 const counts=groups.map(k=>rows.filter(x=>x.tipo===k).length);
 $('nxNormSummary').textContent=rows.length+' normas · '+counts[0]+' principais';
 b.append(el('div','nx-mu',counts[0]+' principais · '+counts[1]+' relacionadas · '+counts[2]+' históricas. Cadastro não equivale a vigilância.'));
 for(const k of groups){
  const group=el('details','nx-norm-group');const label=k==='principal'?'Normas principais':k==='ligada'?'Normas relacionadas':'Histórico';group.append(el('summary','nx-sub',label+' · '+rows.filter(r=>r.tipo===k).length));b.append(group);
  rows.filter(r=>r.tipo===k).forEach(r=>{
   const row=el('div','nx-row nx-norm-row'),title=el('div','nx-norm-title');
   title.append(el('strong','',r.cod+' · '+r.titulo),el('div','nx-mu',r.disciplina||''),el('div','nx-mu',(r.assuntos||[]).join(' ')||('Vínculos: '+((r.ligada_a||[]).join(', ')||'—'))));
   const health=autoHealth(r),has=Boolean(r.ultima_valida);
   const status=k==='historica'?'Histórica':r.modo==='reference'?(has?'Referência documental · sem vigia de novos atos':'Referência pendente'):!r.programada?'Somente catálogo':health==='ok'&&has?'Baseline registrada · coleta válida':health==='stale'?'Coleta atrasada':health==='attention'?'Verificar coleta':has?'Baseline registrada':'Aguardando primeira coleta';
   if(r.programada||r.modo==='reference')title.append(el('div','nx-mu','Última válida: '+date(r.ultima_valida)));
   row.append(title,el('span','nx-chip '+(r.programada&&health==='ok'&&has?'':'c3'),status),source(r.fonte_url,r.link_pendente?'Link provisório':'Fonte cadastrada'));group.append(row);
  });
 }
}
function history(rows,total){
 $('nxHistorySummary').textContent=total+' '+(total===1?'consulta registrada':'consultas registradas');
 const b=clear('nxHistory');if(!total){msg('nxHistory','Nenhuma consulta registrada.');return}
 b.append(el('p','nx-mu','Exibindo '+rows.length+' de '+total+' consultas. A atualização do painel não realiza uma nova varredura.'));
 rows.forEach(r=>{
  const box=el('article','nx-record'),labels={BASELINE:'Primeira versão',SEM_ALTERACAO:'Sem diferença textual',POSSIVEL_ALTERACAO:'Possível alteração',FALHA:'Falha de coleta'};
  box.append(el('strong',r.estado==='FALHA'?'nx-failure':'',(r.cod?r.cod+' · ':'')+(labels[r.estado]||'Estado desconhecido')),el('div','nx-mu',date(r.coletado_em)),source(r.fonte,'Abrir fonte'));
  if(r.erro)box.append(el('p','nx-failure',r.erro));
  if(r.hash_atual)box.append(el('div','nx-hash','SHA-256 da versão: '+r.hash_atual));
  b.append(box);
 });
}
function alerts(rows,total){
 const b=clear('nxList');
 if(!total){msg('nxList','Nenhum alerta registrado nas fontes monitoradas. Isso não comprova ausência de alterações fora das consultas realizadas.');return}
 b.append(el('p','nx-mu','Exibindo '+rows.length+' de '+total+' alertas históricos. Alteração textual não confirma mudança jurídica.'));
 rows.forEach(r=>{
  const box=el('article','nx-card pos');box.append(el('div','nx-hex','?'));
  const body=el('div','nx-alert-body');body.append(el('div','nx-meta','POSSÍVEL ALTERAÇÃO · '+r.cod),el('h3','','Revisão normativa necessária'),el('p','',date(r.criado_em)));
  const dif=r.diferencas||{},items=Array.isArray(dif.artigos)?dif.artigos:[];
  const details=el('div','nx-det');
  if(dif.escopo==='documento_integral'){
   details.append(el('p','','Diferença textual no documento. IDs potencialmente afetados: '+((dif.ids||[]).join(', ')||'A verificar')),el('p','','Primeiro trecho diferente (não é uma interpretação jurídica):'),el('div','nx-mu','Antes'),el('p','nx-delta',dif.trecho_anterior||'—'),el('div','nx-mu','Depois'),el('p','nx-delta',dif.trecho_atual||'—'));
  }else details.append(el('p','','Dispositivos com diferença: '+items.length));
  items.forEach(a=>{
   const d=el('section','nx-delta');d.append(el('strong','','Art. '+a.artigo+' · '+((a.ids||[]).join(', ')||'Sem ID direto')),el('div','nx-mu','Antes'),el('p','',a.antes==null?'Não presente':a.antes),el('div','nx-mu','Depois'),el('p','',a.depois==null?'Não presente':a.depois));details.append(d)
  });
  if(dif.metadados_alterados||dif.anexos_alterados)details.append(el('p','','Metadados ou anexos alterados: conferir versões na fonte oficial.'));
  const act=el('button','nx-btn','Conferir diferenças');act.type='button';act.setAttribute('aria-expanded','false');act.onclick=()=>{const open=box.classList.toggle('open');act.setAttribute('aria-expanded',String(open))};
  body.append(act,details);box.append(body);b.append(box);
 });
}
function coverage(ids){
 const b=clear('nxCov'),ds=[...new Set(BASE.map(x=>x.disciplina))];
 ds.forEach(d=>{const all=BASE.filter(x=>x.disciplina===d),n=all.filter(x=>ids.has(x.id)).length,row=el('div','nx-row');row.append(el('span','',d),el('span','nx-chip '+(n?'':'c3'),n+'/'+all.length+' IDs'),el('span','nx-mu',n===all.length?'IDs vinculados a fonte':n?'Cobertura documental parcial':d==='Português'?'Fora do escopo normativo':'Sem baseline'));b.append(row)});
}
async function load(){
 const ticket=++seq,btn=$('nxReset');btn.disabled=true;
 reset('Carregando registros do Sentinel…');
 try{
  const t=token();if(!t)throw Error('Entre no painel para consultar o Nexus.');
  if(!BASE.length)throw Error('BASE 179 indisponível.');
  const filter={};
  const [cat,vers,cons,al]=await Promise.all([
   read('nexus_status_geral',{select:'cod,titulo,tipo,fonte_url,link_pendente,assuntos,ligada_a,disciplina,programada,modo,ultima_valida,ultima_auto,estado_auto',order:'cod'},t,true),
   read('nexus_versoes',{...filter,select:'hash',limit:'1'},t,true),
   read('nexus_consultas',{...filter,select:'cod,chave,estado,coletado_em,fonte,hash_atual,erro',order:'coletado_em.desc',limit:'20'},t,true),
   read('nexus_alertas',{...filter,select:'consulta,cod,criado_em,diferencas',order:'criado_em.desc',limit:'20'},t,true)
  ]);
  if(ticket!==seq)return;
  const planned=cat.rows.filter(x=>x.programada);
  if(cat.rows.length!==cat.total||!planned.length||!cat.rows.some(x=>x.cod==='LI-01')||!cat.rows.some(x=>x.cod==='DC-01'))throw Error('Catálogo autorizado incompleto ou indisponível.');
  const main=cat.rows.filter(x=>x.tipo==='principal'),have=cat.rows.filter(x=>x.ultima_valida),references=cat.rows.filter(x=>x.modo==='reference');
  if(vers.total<have.length)throw Error('Memória inconsistente');
  const institutional=BASE.filter(x=>x.disciplina===DISC);
  // Um ID entra no numerador quando todas as suas normas principais têm baseline.
  const ids=new Set(BASE.filter(x=>{const required=main.filter(n=>(n.assuntos||[]).includes(x.id));return required.length&&required.every(n=>n.ultima_valida)}).map(x=>x.id));
  const fresh=planned.filter(x=>x.ultima_valida&&autoHealth(x)==='ok').length;
  const failures=planned.filter(x=>autoHealth(x)==='attention').length;
  const stale=planned.filter(x=>autoHealth(x)==='stale').length;
  const pending=planned.length-fresh-failures-stale;
  const health=fresh===planned.length?'Coletas registradas e recentes':failures?'Falha ou dado inconsistente':stale?'Coletas atrasadas':'Coletas pendentes';
  $('nxSchedule').textContent=fresh+'/'+planned.length;
  state('Sentinel 1.0 · '+health);
  androidHealth(al.total?'alert':fresh===planned.length?'ok':(fresh||failures||stale)?'attention':'unknown',al.total?'ALERTAS REGISTRADOS':fresh===planned.length?'COLETAS RECENTES':(fresh||failures||stale)?'VERIFICAR COLETAS':'AGUARDANDO COLETAS');
  gauge('nxCovered',ids.size,BASE.length);gauge('nxPrincipal',main.filter(x=>x.ultima_valida).length,main.length);
  const latest=have.map(x=>x.ultima_valida).sort((a,b)=>Date.parse(b)-Date.parse(a))[0];
  stats([['Versões',vers.total],['Consultas',cons.total],['Alertas reais',al.total,al.total?'p':''],['Última consulta válida',date(latest)]]);
  const inst= institutional.filter(x=>ids.has(x.id)).length;
  logs([planned.filter(x=>x.ultima_valida).length+'/'+planned.length+' normas programadas com baseline. Referências: '+references.filter(x=>x.ultima_valida).length+'/'+references.length+'.','Legislação Institucional: '+inst+'/'+institutional.length+' IDs com fonte registrada.','Coletas recentes: '+fresh+' · falhas: '+failures+' · atrasos: '+stale+' · pendentes: '+pending+'.','Rotinas diárias: 09h17, 09h37, 09h57 e lote às 10h15 (Brasília).','Última consulta válida: '+date(latest)+' (Brasília).','Cobertura documental não comprova vigência, jurisprudência nem descoberta de todos os atos novos.']);
  catalog(cat.rows);history(cons.rows,cons.total);alerts(al.rows,al.total);coverage(ids);
 }catch(e){if(ticket===seq)reset(e.message==='Entre no painel para consultar o Nexus.'?e.message:'Dados indisponíveis · não aferido. Atualize o painel ou entre novamente.')}
 finally{if(ticket===seq)btn.disabled=false}
}
$('nxReset').onclick=load;load();
})();