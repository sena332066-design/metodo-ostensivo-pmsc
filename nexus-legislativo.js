(function(){
'use strict';
const client=window.MO_SESSION_CLIENT;if(!client)return;
const labels={PROPOSTA:'Proposta',TRAMITACAO:'Tramitação',APROVACAO:'Aprovação',VETO_REJEITADO:'Veto derrubado',ENCAMINHADO_PROMULGACAO:'Promulgação pendente',PUBLICACAO_A_CONFERIR:'Publicação a conferir'};
const rank={PROPOSTA:1,TRAMITACAO:2,APROVACAO:3,VETO_REJEITADO:4,ENCAMINHADO_PROMULGACAO:5,PUBLICACAO_A_CONFERIR:6};
const el=(t,c,s)=>{const n=document.createElement(t);if(c)n.className=c;if(s!==undefined)n.textContent=s;return n};
const fmt=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'—';
const stamp=d=>d&&Number.isFinite(Date.parse(d))?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(d)):'—';
const safeHosts=['www.congressonacional.leg.br','www.camara.leg.br','dadosabertos.camara.leg.br','www25.senado.leg.br'];
function link(url){try{const u=new URL(url);if(u.protocol!=='https:'||!safeHosts.includes(u.hostname))return null;const a=el('a','nx-source-link','Fonte oficial');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a}catch{return null}}
function key(x){return (String(x.materia).match(/^(?:PLP?|PEC)\s+\d+\/\d{4}/i)||[x.materia])[0].toUpperCase()}
function groups(events){
 const m=new Map();
 for(const e of events){const k=key(e);if(!m.has(k))m.set(k,[]);m.get(k).push(e)}
 return [...m].map(([k,v])=>{
  v.sort((a,b)=>String(b.data_evento).localeCompare(String(a.data_evento))||(rank[b.etapa]||0)-(rank[a.etapa]||0)||String(a.chave).localeCompare(String(b.chave)));
  // Do not headline an administrative status as a newer legal milestone on the same day.
  return {key:k,head:v[0],events:v};
 }).sort((a,b)=>String(b.head.data_evento).localeCompare(String(a.head.data_evento))||(rank[b.head.etapa]||0)-(rank[a.head.etapa]||0));
}
let panel,body,busy=false,open=new Set(),signature='',expanded=false;
function ensure(){if(panel)return true;const a=document.getElementById('nxInfo')?.closest('section');if(!a)return false;panel=el('section','nx-panel nx-radar-panel');panel.id='nxRadarLegislativo';/* Recolhimento exclusivo pelo nexus-calmo.js; sem controle duplicado. */const h=el('div','nx-head');h.append(el('h2','','Radar legislativo'));panel.append(h);body=el('div','nx-radar-body','Carregando…');panel.append(body);a.after(panel);return true}
function item(x){const n=el('article','nx-event');const meta=el('div','nx-event-meta');meta.append(el('span','nx-event-badge',labels[x.etapa]||x.etapa),el('time','',fmt(x.data_evento)));n.append(meta,el('h3','nx-event-title',x.titulo),el('p','nx-event-text',x.resumo));const foot=el('div','nx-event-footer');foot.append(el('span','nx-mu',(x.ids||[]).join(' · ')+' · '+(x.origem==='VERIFICACAO_DOCUMENTAL'?'Verificação documental':'Coleta automática')));const a=link(x.fonte);if(a)foot.append(a);n.append(foot);return n}
function render(events,status,force=false){
 const sig=JSON.stringify([events,status]);if(!force&&sig===signature)return;signature=sig;
 const n=[],ok=status.filter(x=>x.estado==='OK').length,last=status.map(x=>x.ultima_tentativa).filter(Boolean).sort().at(-1);
 n.push(el('p','nx-mu',ok+'/'+status.length+' rotas válidas · última tentativa '+stamp(last)));
 if(ok!==status.length)n.push(el('p','nx-info-problem','Atenção: '+status.filter(x=>x.estado!=='OK').map(x=>x.fonte+' — '+x.estado).join(' · ')));
 const gs=groups(events);if(!gs.length)n.push(el('p','nx-mu','Nenhum evento legislativo registrado.'));
 else{
 const cards=el('div','nx-radar-cards');
 for(const g of (expanded?gs:gs.slice(0,3))){
 const d=el('details','nx-radar-card');d.open=open.has(g.key);d.ontoggle=()=>{if(d.open)open.add(g.key);else open.delete(g.key)};
 const summary=el('summary','nx-radar-summary');summary.append(el('span','nx-event-kicker',g.key+' · '+fmt(g.head.data_evento)),el('strong','',g.head.titulo),el('span','nx-event-stage',labels[g.head.etapa]||g.head.etapa));d.append(summary);
 const details=el('div','nx-event-detail');for(const e of g.events)details.append(item(e));d.append(details);cards.append(d);
 }
 n.push(cards);
 if(gs.length>3){const b=el('button','nx-btn',expanded?'Mostrar menos':'Mostrar mais projetos');b.type='button';b.onclick=()=>{expanded=!expanded;render(events,status,true)};n.push(b)}
 }
 n.push(el('p','nx-mu','Projetos e tramitação não equivalem a lei vigente. Toque no projeto para ver fontes e histórico.'));
 body.replaceChildren(...n);
}
async function load(){
 if(document.hidden||busy||!ensure())return;busy=true;
 try{const s=await client.auth.getSession();if(s.error||!s.data.session)throw Error('Entre na sua conta.');
 const [e,h]=await Promise.all([client.from('nexus_legislativo_eventos').select('*').order('data_evento',{ascending:false}).order('registrado_em',{ascending:false}).limit(60),client.from('nexus_legislativo_status').select('*').order('fonte')]);
 if(e.error||h.error||!Array.isArray(e.data)||!Array.isArray(h.data)||h.data.length!==3)throw Error('Radar indisponível; não significa ausência de alterações.');
 render(e.data,h.data);
 }catch(e){signature='';body.replaceChildren(el('p','nx-mu',e.message||'Radar indisponível.'))}finally{busy=false}
}
load();setInterval(load,60000);document.addEventListener('visibilitychange',load);
})();