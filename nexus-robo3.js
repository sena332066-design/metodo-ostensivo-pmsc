(function(){
'use strict';
var f=document.getElementById('nxAndroid');
if(!f)return;
var host=document.querySelector('.nx-brief')||f.parentNode;
var b=document.createElement('section');
b.className='nx3-say';
b.hidden=true;
b.setAttribute('role','status');
b.setAttribute('aria-live','polite');
b.innerHTML='<div class="nx3-h"><strong class="nx3-k"></strong><button type="button" class="nx3-x" aria-label="Fechar">×</button></div><p class="nx3-t"></p><div class="nx3-nav"><button type="button" class="nx3-pv" aria-label="Informação anterior">‹</button><span class="nx3-n"></span><button type="button" class="nx3-nx" aria-label="Próxima informação">›</button></div>';
host.insertBefore(b,host.firstChild);
var kk=b.querySelector('.nx3-k'),tx=b.querySelector('.nx3-t'),nn=b.querySelector('.nx3-n'),nav=b.querySelector('.nx3-nav');
var items=[],cur=0,t1,t2,stamp=0,cache=null;
var labels={queued:'Na fila',running:'Em execução',complete:'Concluída',partial:'Parcial',expired:'Não confirmada'};
function clamp(v){return Math.max(-1,Math.min(1,v))}
function txt(id){var n=document.getElementById(id);return n?n.textContent.replace(/\s+/g,' ').trim():''}
function fmt(x){return x&&isFinite(Date.parse(x))?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(x)):'—'}
function dur(a,c){var x=Date.parse(a),y=Date.parse(c);if(!isFinite(x)||!isFinite(y)||x>y)return '—';var s=Math.floor((y-x)/1000);return Math.floor(s/60)+'min '+String(s%60).padStart(2,'0')+'s'}
function plural(n,a,b){return n+' '+(n===1?a:b)}
function fromJobs(rows){
var j=rows[0],a=[];
var done=j.concluido_em||j.solicitado_em;
a.push({k:'Última varredura',t:(labels[j.estado]||j.estado)+' em '+fmt(done)+'.'});
a.push({k:'Normas verificadas',t:j.validas+' de '+j.total+' normas válidas'+(j.processadas!=null?' ('+j.processadas+' processadas).':'.')});
a.push({k:'Alterações',t:(j.alteracoes?plural(j.alteracoes,'possível alteração textual para conferir','possíveis alterações textuais para conferir'):'Nenhuma alteração textual detectada')+(j.falhas?'; '+plural(j.falhas,'falha de coleta','falhas de coleta')+'.':'; sem falhas de coleta.')});
a.push({k:'Tempos',t:'Fila '+dur(j.solicitado_em,j.iniciado_em)+' · Coleta '+dur(j.iniciado_em,j.concluido_em)+' · Total '+dur(j.solicitado_em,j.concluido_em)});
if(rows.length>1){var ok=rows.filter(function(r){return r.estado==='complete'}).length,al=rows.filter(function(r){return r.alteracoes>0}).length;a.push({k:'Histórico recente',t:'Nas últimas '+rows.length+' varreduras: '+ok+' concluídas e '+al+' com possíveis alterações.'})}
var c=txt('nxAlertCount');
if(c&&c!=='—')a.push({k:'Alertas das normas',t:c+' no painel.'});
return a
}
function fallback(){
var a=[],m=txt('nxScanMessage')||txt('nxAndroidStatus');
if(m&&!/^(Conectando|Consultando|Carregando)/.test(m))a.push({k:'Status',t:m});
var t=txt('nxScanTime');if(t)a.push({k:'Tempos',t:t});
var c=txt('nxAlertCount');if(c&&c!=='—')a.push({k:'Alertas das normas',t:c+' no painel.'});
if(!a.length)a.push({k:'Policial Nexus',t:'Sem dados de varredura disponíveis agora.'});
return a
}
function load(){
var c=window.MO_SESSION_CLIENT;
if(!c||!c.from)return Promise.resolve(fallback());
if(cache&&Date.now()-stamp<20000)return Promise.resolve(cache);
return c.from('nexus_varredura_status').select('estado,total,processadas,validas,falhas,alteracoes,solicitado_em,iniciado_em,concluido_em').order('solicitado_em',{ascending:false}).limit(10).then(function(r){
if(r.error||!Array.isArray(r.data)||!r.data.length)return fallback();
cache=fromJobs(r.data);stamp=Date.now();return cache
}).catch(function(){return fallback()})
}
function show(){
if(cur<0)cur=items.length-1;
if(cur>=items.length)cur=0;
kk.textContent=items[cur].k;
tx.textContent=items[cur].t;
nn.textContent=(cur+1)+' de '+items.length;
nav.hidden=items.length<2;
b.hidden=false
}
function hide(){b.hidden=true}
b.addEventListener('click',function(e){
e.stopPropagation();
if(e.target.closest('.nx3-x'))hide();
else if(e.target.closest('.nx3-nx')){cur++;show()}
else if(e.target.closest('.nx3-pv')){cur--;show()}
});
document.addEventListener('keydown',function(e){if(e.key==='Escape')hide()});
f.addEventListener('click',function(e){
var r=f.getBoundingClientRect();
if(!r.width)return;
var dx=clamp((e.clientX-(r.left+r.width/2))/(r.width/2));
var dy=clamp((e.clientY-(r.top+r.height*.3))/(r.height/2));
f.style.setProperty('--hx',(dx*10).toFixed(1)+'px');
f.style.setProperty('--hy',(dy*6).toFixed(1)+'px');
f.style.setProperty('--hr',(dx*9).toFixed(1)+'deg');
f.classList.remove('nx3-alert');
void f.offsetWidth;
f.classList.add('nx3-alert');
var open=!b.hidden;
if(!open){items=[{k:'Policial Nexus',t:'Consultando a última varredura…'}];cur=0;show()}
load().then(function(a){items=a;cur=open?(cur+1):0;show()});
clearTimeout(t1);clearTimeout(t2);
t1=setTimeout(function(){f.style.removeProperty('--hx');f.style.removeProperty('--hy');f.style.removeProperty('--hr')},1600);
t2=setTimeout(function(){f.classList.remove('nx3-alert')},3200);
});
})();
