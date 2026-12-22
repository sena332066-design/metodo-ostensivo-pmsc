(function(){
'use strict';
const C=window.MO_CONFIG,client=window.MO_SESSION_CLIENT;if(!C||!client)return;
const labels={PROPOSTA:'Preventivo · proposta',TRAMITACAO:'Relevante · tramitação',APROVACAO:'Muito relevante · aprovação',VETO_REJEITADO:'Muito relevante · veto rejeitado',ENCAMINHADO_PROMULGACAO:'Muito relevante · promulgação pendente',PUBLICACAO_A_CONFERIR:'Prioritário · publicação a conferir'};
const el=(t,c,s)=>{const n=document.createElement(t);if(c)n.className=c;if(s!==undefined)n.textContent=s;return n};
let panel,body,busy=false;
function ensure(){if(panel)return true;const a=document.getElementById('nxInfo')?.closest('section');if(!a)return false;panel=el('section','nx-panel nx-feed');panel.id='nxRadarLegislativo';panel.append(el('h2','nx-sub','Radar legislativo preventivo'));body=el('div','nx-feed-body','Carregando…');panel.append(body);a.after(panel);return true}
const fmt=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'—';
async function load(){
 if(document.hidden||busy||!ensure())return;busy=true;
 try{
 const s=await client.auth.getSession();if(s.error||!s.data.session)throw Error('Entre na sua conta.');
 const [e,h]=await Promise.all([client.from('nexus_legislativo_eventos').select('*').order('data_evento',{ascending:false}).order('registrado_em',{ascending:false}).limit(15),client.from('nexus_legislativo_status').select('*').order('fonte')]);
 if(e.error||h.error)throw Error('Radar indisponível; não significa ausência de alterações.');
 const n=[el('p','nx-mu','Tramitação e alertas preventivos. Não alteram automaticamente a lei nem o edital.')];
 const ok=h.data.filter(x=>x.estado==='OK').length;
 n.push(el('p','nx-mu',ok+'/'+h.data.length+' fontes validadas na última tentativa. '+h.data.filter(x=>x.estado!=='OK').map(x=>x.fonte+': '+x.estado).join(' · ')));
 const list=el('ol','nx-tl');
 for(const x of e.data){
 const li=el('li','nx-tl-i pend');li.append(el('div','nx-badge2',labels[x.etapa]||x.etapa),el('div','nx-tl-top',fmt(x.data_evento)+' · '+x.materia),el('div','nx-tl-title',x.titulo),el('div','nx-tl-sum',x.resumo),el('small','nx-mu',(x.ids||[]).join(' · ')+' · '+(x.origem==='VERIFICACAO_DOCUMENTAL'?'Verificação documental':'Coleta automática')));
 try{const u=new URL(x.fonte);if(u.protocol==='https:'&&['www.congressonacional.leg.br','www.camara.leg.br','dadosabertos.camara.leg.br','www25.senado.leg.br'].includes(u.hostname)){const a=el('a','nx-tag nx-src-l','Fonte oficial');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';li.append(a)}}catch{}
 list.append(li);
 }
 n.push(list);body.replaceChildren(...n);
 }catch(e){body.replaceChildren(el('p','nx-mu',e.message||'Radar indisponível.'))}finally{busy=false}
}
load();setInterval(load,60000);document.addEventListener('visibilitychange',load);
})();