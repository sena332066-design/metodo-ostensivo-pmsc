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
b.innerHTML='<div class="nx3-h"><strong class="nx3-k"></strong><button type="button" class="nx3-x" aria-label="Fechar">×</button></div><p class="nx3-t"></p><button type="button" class="nx3-go" hidden></button><div class="nx3-nav"><button type="button" class="nx3-pv" aria-label="Informação anterior">‹</button><span class="nx3-n"></span><button type="button" class="nx3-nx" aria-label="Próxima informação">›</button></div>';
host.insertBefore(b,host.firstChild);
var kk=b.querySelector('.nx3-k'),tx=b.querySelector('.nx3-t'),go=b.querySelector('.nx3-go'),nn=b.querySelector('.nx3-n'),nav=b.querySelector('.nx3-nav');
var items=[],cur=0,t1,t2,stamp=0,rows=null;
function clamp(v){return Math.max(-1,Math.min(1,v))}
function txt(id){var n=document.getElementById(id);return n?n.textContent.replace(/\s+/g,' ').trim():''}
function fmt(x){return x&&isFinite(Date.parse(x))?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(x)):'—'}
function rel(x){var m=Math.round((Date.now()-Date.parse(x))/60000);if(!isFinite(m))return '';if(m<1)return 'agora há pouco';if(m<60)return 'há '+m+' min';var h=Math.round(m/60);if(h<48)return 'há '+h+' h';return 'há '+Math.round(h/24)+' dias'}
function plural(n,a,c){return n+' '+(n===1?a:c)}
function simMode(){
var s='';
try{s+=location.search}catch(e){}
try{if(window.parent&&window.parent!==window)s+='&'+window.parent.location.search}catch(e){}
var m=s.match(/[?&]simular=(alertas|falhas|antiga|andamento)/);
return m?m[1]:''
}
function pendingCount(){var n=document.getElementById('nxAlertCount');if(!n||n.hidden)return 0;var m=(n.textContent||'').match(/\d+/);return m?+m[0]:0}
function target(kind){
if(kind==='alerts'){var l=document.getElementById('nxList');return l?(l.closest('section')||l):null}
return document.getElementById('nxScan')
}
function goTo(kind){
var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
if(kind==='alerts'){var p=document.getElementById('nxPending');if(p&&p.getAttribute('aria-pressed')!=='true')p.click()}
var t=target(kind);
if(!t)return;
t.scrollIntoView({behavior:reduce?'auto':'smooth',block:kind==='alerts'?'start':'center'});
t.classList.remove('nx3-flash');
void t.offsetWidth;
t.classList.add('nx3-flash');
setTimeout(function(){t.classList.remove('nx3-flash')},2200);
if(kind==='scan'&&t.focus)t.focus({preventScroll:true})
}
function build(rs){
var msg=txt('nxScanMessage');
if(/^Conectando/.test(msg))return [{k:'Policial Nexus',t:'Ainda conectando. Toque de novo em alguns segundos.'}];
if(/^(Entre|Conexão|Sessão)/.test(msg))return [{k:'Atenção',tone:'warn',t:msg}];
if(!rs.length)return [{k:'Recomendação',tone:'warn',t:'Ainda não há varreduras registradas. Rode a primeira para começar a vigiar as normas.',go:'scan'}];
var j=rs[0],last=null,i;
for(i=0;i<rs.length;i++){if(rs[i].concluido_em){last=rs[i];break}}
var pend=pendingCount();
var sp=+((txt('nxInfo').match(/(\d+) fontes precisam de atenção/)||[])[1]||0);
var act=j.estado==='queued'||j.estado==='running';
var sim=simMode();
if(sim==='alertas'){pend=3}
else if(sim==='falhas'){pend=0;sp=2;act=false}
else if(sim==='antiga'){pend=0;sp=0;act=false;last={estado:'complete',falhas:0,validas:last?last.validas:31,total:last?last.total:31,alteracoes:0,concluido_em:new Date(Date.now()-72*3600000).toISOString()}}
else if(sim==='andamento'){pend=0;sp=0;act=true;j={estado:'running',processadas:12,total:31,solicitado_em:new Date().toISOString()}}
var ref=last?rel(last.concluido_em)+' ('+fmt(last.concluido_em)+')':'';
var age=last?(Date.now()-Date.parse(last.concluido_em))/3600000:null;
var fails=Math.max(last?(last.falhas||0):0,sp);
var partial=(last&&last.estado==='partial')||fails>0;
if(sim==='alertas'||sim==='antiga'||sim==='andamento'){partial=false}
var first,why,a=[],ctx=null;
if(rs.length>1){var ok=rs.filter(function(r){return r.estado==='complete'}).length,al=rs.filter(function(r){return r.alteracoes>0}).length;ctx={k:'Contexto',t:'Nas últimas '+rs.length+' varreduras: '+ok+' concluídas e '+al+' com possíveis alterações.'}}
if(pend>0){
first={k:'Atenção',tone:'warn',t:'Confira '+plural(pend,'alerta pendente','alertas pendentes')+' antes de estudar essas normas.',go:'alerts'};
why='São possíveis alterações textuais. Compare o antes e o depois e confirme na fonte oficial.'+(ref?' Última varredura '+ref+'.':'')
}else if(partial){
first={k:'Atenção',tone:'warn',t:(fails?plural(fails,'fonte sem coleta válida recente','fontes sem coleta válida recente'):'Algumas fontes sem coleta válida')+'. O resultado pode estar incompleto.',go:'scan'};
why=last?'Última varredura: '+last.validas+' de '+last.total+' normas válidas ('+ref+').':'Há fontes que precisam de atenção.'
}else if(act){
first={k:'Recomendação',tone:'ok',t:'Checagem em andamento. Volte aqui quando terminar.'};
why=j.estado==='running'?'Coletando '+j.processadas+' de '+j.total+' fontes.':'Solicitada '+rel(j.solicitado_em)+'. Aguardando início da coleta.'
}else if(age===null||age>24){
first={k:'Atenção',tone:'warn',t:last?'A última checagem foi '+rel(last.concluido_em)+'. Rode uma nova.':'Nenhuma checagem concluída ainda. Rode uma nova.',go:'scan'};
why=last?'Última varredura concluída em '+fmt(last.concluido_em)+'. Não há pendências registradas.':'Sem varredura concluída no histórico.'
}else{
first={k:'Recomendação',tone:'ok',t:'Tudo em dia. Última checagem '+rel(last.concluido_em)+', sem pendências.'};
why='Nenhuma alteração textual pendente. '+last.validas+' de '+last.total+' normas com coleta válida ('+fmt(last.concluido_em)+').'
}
if(sim)first.k+=' · simulação';
a.push(first,{k:sim?'Motivo · simulação':'Motivo',t:why});
if(ctx)a.push(ctx);
return a
}
function load(){
var c=window.MO_SESSION_CLIENT;
if(!c||!c.from)return Promise.resolve(null);
if(rows&&Date.now()-stamp<20000)return Promise.resolve(rows);
return c.from('nexus_varredura_status').select('estado,total,processadas,validas,falhas,alteracoes,solicitado_em,iniciado_em,concluido_em').order('solicitado_em',{ascending:false}).limit(10).then(function(r){
if(r.error||!Array.isArray(r.data))return null;
rows=r.data;stamp=Date.now();return rows
}).catch(function(){return null})
}
function show(){
if(cur<0)cur=items.length-1;
if(cur>=items.length)cur=0;
var it=items[cur];
kk.textContent=it.k;
b.setAttribute('data-tone',it.tone||'ok');
tx.textContent=it.t;
if(it.go&&target(it.go)){go.hidden=false;go.textContent=it.go==='alerts'?'Ver alertas':'Ir à varredura';go.setAttribute('data-go',it.go)}else go.hidden=true;
nn.textContent=(cur+1)+' de '+items.length;
nav.hidden=items.length<2;
b.hidden=false
}
function hide(){b.hidden=true}
b.addEventListener('click',function(e){
e.stopPropagation();
if(e.target.closest('.nx3-x'))hide();
else if(e.target.closest('.nx3-go'))goTo(go.getAttribute('data-go'));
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
if(!open){items=[{k:'Policial Nexus',t:'Analisando a situação das normas…'}];cur=0;show()}
load().then(function(rs){
items=rs===null?[{k:'Atenção',tone:'warn',t:'Não consegui consultar o histórico de varreduras agora. Tente novamente em instantes.'}]:build(rs);
cur=open?(cur+1):0;show()
});
clearTimeout(t1);clearTimeout(t2);
t1=setTimeout(function(){f.style.removeProperty('--hx');f.style.removeProperty('--hy');f.style.removeProperty('--hr')},1600);
t2=setTimeout(function(){f.classList.remove('nx3-alert')},3200);
});
})();
