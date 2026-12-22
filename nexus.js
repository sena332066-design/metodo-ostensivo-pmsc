/* Sentinel 0.4: somente leitura. Não realiza coleta externa nem altera a legislação. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const C=window.MO_CONFIG, BASE=window.MO_BASE||[];
const PILOT='LI-01', DISC='Legislação Institucional';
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
function reset(s){state(s);androidHealth('unknown','ESTADO NÃO AFERIDO');$('nxHistorySummary').textContent='Histórico real · Não aferido';$('nxNormSummary').textContent='Legislação Institucional · Não aferido';$('nxSchedule').textContent='—';gauge('nxCovered',null,0);gauge('nxPrincipal',null,0);stats([['Versões','—'],['Consultas','—'],['Alertas reais','—'],['Última consulta válida','—']]);PANELS.forEach(id=>msg(id,s));logs([s,'Coleta diária programada às 09h17 (Brasília); estado não aferido.'])}
function catalog(rows,has){
 const b=clear('nxNorm'),groups=['principal','ligada','historica'];
 const counts=groups.map(k=>rows.filter(x=>x.tipo===k).length);
 $('nxNormSummary').textContent=rows.length+' normas · '+counts[0]+' principais';
 b.append(el('div','nx-mu',counts[0]+' principais · '+counts[1]+' relacionadas · '+counts[2]+' históricas. Cadastro não equivale a vigilância.'));
 for(const k of groups){
  b.append(el('h3','nx-sub',k==='principal'?'Normas principais':k==='ligada'?'Normas relacionadas':'Histórico'));
  rows.filter(r=>r.tipo===k).forEach(r=>{
   const row=el('div','nx-row nx-norm-row'),title=el('div','nx-norm-title');
   title.append(el('strong','',r.cod+' · '+r.titulo),el('div','nx-mu',(r.assuntos||[]).join(' ')||('Vínculos: '+((r.ligada_a||[]).join(', ')||'—'))));
   const status=k==='historica'?'Histórica':r.cod===PILOT&&has?'Baseline registrada':'Somente catálogo';
   row.append(title,el('span','nx-chip '+(r.cod===PILOT&&has?'':'c3'),status),source(r.fonte_url,r.link_pendente?'Link provisório':'Fonte cadastrada'));b.append(row);
  });
 }
}
function history(rows,total){
 $('nxHistorySummary').textContent=total+' '+(total===1?'consulta registrada':'consultas registradas');
 const b=clear('nxHistory');if(!total){msg('nxHistory','Nenhuma consulta registrada.');return}
 b.append(el('p','nx-mu','Exibindo '+rows.length+' de '+total+' consultas. A atualização do painel não realiza uma nova varredura.'));
 rows.forEach(r=>{
  const box=el('article','nx-record'),labels={BASELINE:'Primeira versão',SEM_ALTERACAO:'Sem diferença textual',POSSIVEL_ALTERACAO:'Possível alteração',FALHA:'Falha de coleta'};
  box.append(el('strong',r.estado==='FALHA'?'nx-failure':'',labels[r.estado]||'Estado desconhecido'),el('div','nx-mu',date(r.coletado_em)),source(r.fonte,'Abrir fonte'));
  if(r.erro)box.append(el('p','nx-failure',r.erro));
  if(r.hash_atual)box.append(el('div','nx-hash','SHA-256 da versão: '+r.hash_atual));
  b.append(box);
 });
}
function alerts(rows,total){
 const b=clear('nxList');
 if(!total){msg('nxList','Nenhum alerta registrado no piloto LI-01. Isso não comprova ausência de alterações fora das consultas realizadas.');return}
 b.append(el('p','nx-mu','Exibindo '+rows.length+' de '+total+' alertas históricos. Alteração textual não confirma mudança jurídica.'));
 rows.forEach(r=>{
  const box=el('article','nx-card pos');box.append(el('div','nx-hex','?'));
  const body=el('div','nx-alert-body');body.append(el('div','nx-meta','POSSÍVEL ALTERAÇÃO · '+r.cod),el('h3','','Revisão normativa necessária'),el('p','',date(r.criado_em)));
  const dif=r.diferencas||{},items=Array.isArray(dif.artigos)?dif.artigos:[];
  const details=el('div','nx-det');details.append(el('p','','Dispositivos com diferença: '+items.length));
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
 ds.forEach(d=>{const all=BASE.filter(x=>x.disciplina===d),n=all.filter(x=>ids.has(x.id)).length,row=el('div','nx-row');row.append(el('span','',d),el('span','nx-chip '+(n?'':'c3'),n+'/'+all.length+' IDs'),el('span','nx-mu',n?'Baseline parcial':'Sem baseline'));b.append(row)});
}
async function load(){
 const ticket=++seq,btn=$('nxReset');btn.disabled=true;
 reset('Carregando registros do Sentinel…');
 try{
  const t=token();if(!t)throw Error('Entre no painel para consultar o Nexus.');
  if(!BASE.length)throw Error('BASE 179 indisponível.');
  const filter={cod:'eq.'+PILOT};
  const [cat,vers,cons,ok,al,auto]=await Promise.all([
   read('nexus_normas',{select:'cod,titulo,tipo,fonte_url,link_pendente,assuntos,ligada_a',disciplina:'eq.'+DISC,order:'cod'},t,true),
   read('nexus_versoes',{...filter,select:'hash,primeira_coleta',order:'primeira_coleta.desc',limit:'1'},t,true),
   read('nexus_consultas',{...filter,select:'chave,estado,coletado_em,fonte,hash_atual,erro',order:'coletado_em.desc',limit:'20'},t,true),
   read('nexus_consultas',{...filter,select:'coletado_em,hash_atual',hash_atual:'not.is.null',order:'coletado_em.desc',limit:'1'},t),
   read('nexus_alertas',{...filter,select:'consulta,cod,criado_em,diferencas',order:'criado_em.desc',limit:'20'},t,true),
   read('nexus_consultas',{...filter,select:'chave,coletado_em,estado',chave:'like.ALESC-LI01-AUTO-*',order:'coletado_em.desc',limit:'1'},t)
  ]);
  if(ticket!==seq)return;
  const pilot=cat.rows.find(x=>x.cod===PILOT&&x.tipo==='principal');
  if(!pilot||cat.rows.length!==cat.total)throw Error('Catálogo autorizado incompleto ou indisponível.');
  const last=ok.rows[0],has=Boolean(last&&vers.total);
  if(Boolean(last)!==Boolean(vers.total))throw Error('Memória normativa inconsistente.');
  const institutional=BASE.filter(x=>x.disciplina===DISC),valid=new Set(institutional.map(x=>x.id));
  const ids=new Set(has?(pilot.assuntos||[]).filter(id=>valid.has(id)):[]);
  const principals=cat.rows.filter(x=>x.tipo==='principal').length;
  const lastAuto=auto.rows[0], age=lastAuto?(Date.now()-Date.parse(lastAuto.coletado_em))/3600000:Infinity;
  const health=!lastAuto?'Aguardando primeira coleta':!Number.isFinite(age)||age < -1?'Data não aferida':lastAuto.estado==='FALHA'?'Falha na última coleta automática':age>36?'Coleta automática atrasada':'Última coleta automática válida';
  $('nxSchedule').textContent=!lastAuto?'—':health==='Última coleta automática válida'?'OK':health==='Coleta automática atrasada'?'ATRASO':'ATENÇÃO';
  state('Piloto LI-01 · '+health);
  androidHealth(al.total?'alert':health==='Última coleta automática válida'?'ok':lastAuto?'attention':'unknown',al.total?'ALERTAS REGISTRADOS':health==='Última coleta automática válida'?'ÚLTIMA COLETA VÁLIDA':lastAuto?'VERIFICAR COLETA':'AGUARDANDO COLETA');
  gauge('nxCovered',ids.size,institutional.length);gauge('nxPrincipal',has?1:0,principals);
  stats([['Versões',vers.total],['Consultas',cons.total],['Alertas reais',al.total,al.total?'p':''],['Última consulta válida',date(last&&last.coletado_em)]]);
  logs([has?'Estatuto da PMSC: versão de referência armazenada.':'Estatuto da PMSC: nenhuma versão de referência registrada.', 'Última consulta válida: '+date(last&&last.coletado_em)+' (Brasília).', 'Última tentativa: '+(cons.rows[0]?cons.rows[0].estado+' · '+date(cons.rows[0].coletado_em):'nenhuma registrada')+'.','Escopo: LI-01 · texto compilado ALESC. Coleta diária programada às 09h17 (Brasília).', 'Última execução automática registrada: '+date(lastAuto&&lastAuto.coletado_em)+' · '+health+'.']);
  catalog(cat.rows,has);history(cons.rows,cons.total);alerts(al.rows,al.total);coverage(ids);
 }catch(e){if(ticket===seq)reset(e.message==='Entre no painel para consultar o Nexus.'?e.message:'Dados indisponíveis · não aferido. Atualize o painel ou entre novamente.')}
 finally{if(ticket===seq)btn.disabled=false}
}
$('nxReset').onclick=load;load();
})();