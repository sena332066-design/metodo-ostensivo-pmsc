(function(){
'use strict';const c=window.MO_SESSION_CLIENT;if(!c)return;
const el=(t,s)=>{const n=document.createElement(t);if(s!==undefined)n.textContent=s;return n};
const fmt=x=>x&&Number.isFinite(Date.parse(x))?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(x)):'—';
const dur=(a,b)=>{const x=Date.parse(a),y=Date.parse(b);if(!Number.isFinite(x)||!Number.isFinite(y)||x>y)return '—';const s=Math.floor((y-x)/1000);return Math.floor(s/60)+'min '+String(s%60).padStart(2,'0')+'s'};
const labels={queued:'Na fila',running:'Em execução',complete:'Concluída',partial:'Parcial',expired:'Não confirmada'};
const main=document.getElementById('nx');if(!main)return;
const panel=el('details');panel.className='nx-panel nx-history';panel.id='nxOperationalHistory';panel.append(el('summary','Histórico de varreduras'));const body=el('div','Abra para consultar os registros reais.');body.className='nx-history-body';panel.append(body);main.append(panel);
let busy=false;
async function load(){if(!panel.open||document.hidden||busy)return;busy=true;
 try{const s=await c.auth.getSession();if(s.error||!s.data.session)throw Error('Entre na sua conta.');
 const r=await c.from('nexus_varredura_status').select('estado,total,processadas,validas,falhas,alteracoes,solicitado_em,iniciado_em,concluido_em').order('solicitado_em',{ascending:false}).limit(10);
 if(r.error||!Array.isArray(r.data))throw Error('Histórico indisponível.');
 const n=r.data.map(j=>{const a=el('article');a.className='nx-history-row';a.append(el('strong',(labels[j.estado]||j.estado)+' · '+j.validas+'/'+j.total+' válidas'),el('p','Solicitada '+fmt(j.solicitado_em)),el('p','Fila: '+dur(j.solicitado_em,j.iniciado_em)+' · Coleta: '+dur(j.iniciado_em,j.concluido_em)),el('p',j.falhas+' falhas · '+j.alteracoes+' possíveis alterações'));return a});body.replaceChildren(...(n.length?n:[el('p','Nenhum registro.')]));
 }catch(e){body.replaceChildren(el('p',e.message||'Histórico indisponível.'))}finally{busy=false}}
panel.ontoggle=load;setInterval(load,30000);document.addEventListener('visibilitychange',load);
})();