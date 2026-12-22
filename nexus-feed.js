(function(){
'use strict';
var C=window.MO_CONFIG;
if(!C)return;
var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var shown=8,state=null,loading=false,first=true;
var JOB={queued:'Na fila',running:'Em execução',complete:'Concluída',partial:'Parcial',expired:'Não confirmada'};
var EST={BASELINE:'Linha de base',SEM_ALTERACAO:'Sem alteração',POSSIVEL_ALTERACAO:'Possível alteração',FALHA:'Falha'};
function $(id){return document.getElementById(id)}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=String(x);return e}
var client=window.MO_SESSION_CLIENT||(window.MO_SESSION_CLIENT=window.supabase.createClient(C.url,C.publishableKey,{auth:{detectSessionInUrl:false}}));
async function token(){try{var r=await client.auth.getSession();return r.error?null:r.data.session?.access_token||null}catch(e){return null}}
async function get(path,params){
var t=await token();
if(!t)throw new Error('sem sessao');
var u=new URL('/rest/v1/'+path,C.url);
Object.keys(params).forEach(function(k){u.searchParams.set(k,params[k])});
var ctl=new AbortController(),to=setTimeout(function(){ctl.abort()},15000);
return fetch(u,{headers:{apikey:C.publishableKey,Authorization:'Bearer '+t},cache:'no-store',signal:ctl.signal}).then(function(r){if(!r.ok)throw new Error('status '+r.status);return r.json()}).then(function(d){if(!Array.isArray(d))throw new Error('resposta invalida');return d}).finally(function(){clearTimeout(to)});
}
function fmt(s){if(!s)return '—';var d=new Date(s);return isFinite(+d)?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(d):'—'}
function ago(s){var t=Date.parse(s);if(!isFinite(t))return '—';var m=Math.max(0,Math.round((Date.now()-t)/60000));if(m<1)return 'agora';if(m<60)return 'há '+m+' min';var h=Math.round(m/60);if(h<48)return 'há '+h+' h';return 'há '+Math.round(h/24)+' d'}
function dur(a,b){var x=Date.parse(a),y=Date.parse(b);if(!isFinite(x)||!isFinite(y)||y<x)return '';var s=Math.round((y-x)/1000);return Math.floor(s/60)+'min '+String(s%60).padStart(2,'0')+'s'}
function uniq(a){return a.filter(function(v,i){return a.indexOf(v)===i})}
function chips(label,list,max){
if(!list.length)return null;
var w=el('div','nx-tags');
w.append(el('span','nx-tags-l',label));
list.slice(0,max).forEach(function(v){w.append(el('span','nx-tag',v))});
if(list.length>max)w.append(el('span','nx-tag','+'+(list.length-max)));
return w;
}
function summary(dif){
dif=dif||{};
var items=Array.isArray(dif.artigos)?dif.artigos:[],ids=[],out;
items.forEach(function(a){(a.ids||[]).forEach(function(i){ids.push(String(i))})});
if(dif.escopo==='documento_integral'){ids=ids.concat((dif.ids||[]).map(String));out='Texto integral alterado'}
else if(items.length){var arts=items.map(function(a){return a.artigo}).filter(function(v){return v!=null});out=items.length+(items.length>1?' artigos alterados':' artigo alterado')+(arts.length?': Art. '+arts.slice(0,4).join(', ')+(arts.length>4?'…':''):'')}
else out='Diferenças a conferir na fonte oficial';
if(dif.metadados_alterados||dif.anexos_alterados)out+=' · metadados ou anexos';
return {text:out,ids:uniq(ids)};
}
function link(url){try{var u=new URL(url);if(u.protocol!=='https:')throw 0;var a=el('a','nx-tag nx-src-l','Fonte oficial');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a}catch(e){return null}}
function tile(n,label,kind){var t=el('div','nx-stat2'+(kind?' '+kind:''));var b=el('b','',n);if(typeof n==='number')b.setAttribute('data-to',n);t.append(b,el('span','',label));return t}
function countUp(b){var to=Number(b.getAttribute('data-to'));if(!(to>0))return;var t0=performance.now();function tick(t){var p=Math.min(1,(t-t0)/900),e=1-Math.pow(1-p,3);b.textContent=p<1?Math.round(to*e):to;if(p<1)requestAnimationFrame(tick)}requestAnimationFrame(tick)}
function ensure(){
if($('nxFeed'))return true;
var info=$('nxInfo'),anchor=info&&info.closest('section');
if(!anchor)return false;
function sec(id,tid,title,body,cls){
var s=el('section','nx-panel '+cls);s.id=id;s.setAttribute('aria-labelledby',tid);
var h=el('div','nx-head'),t=el('h2','',title);t.id=tid;h.append(t);
var lv=el('span','nx-live');lv.append(el('i'),document.createTextNode('AO VIVO'));h.append(lv);
var b=el('div','nx-feed-body');b.id=body;s.append(h,b);return s;
}
anchor.after(sec('nxFeed','nxFeedTitle','Atualizações das normas','nxFeedBody','nx-feed'),sec('nxLog','nxLogTitle','Registro do sistema','nxLogBody','nx-log'));
return true;
}
function renderFeed(anim){
var body=$('nxFeedBody'),alerts=state.alerts,src=state.src,map={};
src.forEach(function(r){map[r.cod]=r});
var pend=alerts.filter(function(a){return !a.conferido_em}).length;
var last=src.map(function(r){return r.ultima_auto}).filter(Boolean).sort(function(a,b){return Date.parse(b)-Date.parse(a)})[0];
var nodes=[],stats=el('div','nx-stats2');
stats.append(tile(alerts.length>=30?'30+':alerts.length,'Alterações'),tile(pend,'Pendentes',pend?'warn':''),tile(alerts.length-pend,'Conferidas'),tile(src.length,'Normas vigiadas'));
Array.prototype.forEach.call(stats.children,function(t,i){t.style.setProperty('--i',i)});
nodes.push(stats);
nodes.push(el('p','nx-mu nx-last','Última verificação automática: '+fmt(last)+(last?' · '+ago(last):'')));
if(!alerts.length){nodes.push(el('div','nx-empty','Nenhuma alteração normativa registrada até agora. Cada norma segue em vigilância e qualquer mudança aparece aqui.'))}
else{
var ol=el('ol','nx-tl');
alerts.slice(0,shown).forEach(function(a,i){
var s=summary(a.diferencas),m=map[a.cod]||{};
var li=el('li','nx-tl-i '+(a.conferido_em?'done':'pend'));li.style.setProperty('--i',i);
li.append(el('i','nx-tl-dot'));
var top=el('div','nx-tl-top');top.append(el('time','',fmt(a.criado_em)),el('span','nx-badge2',a.conferido_em?'Conferido':'Pendente'));
li.append(top,el('div','nx-tl-title',a.titulo||m.titulo||a.cod));
var meta=[m.disciplina,m.tipo].filter(Boolean).join(' · ');
if(meta)li.append(el('div','nx-mu nx-tl-meta',meta));
li.append(el('div','nx-tl-sum',s.text));
var as=Array.isArray(m.assuntos)?m.assuntos.map(String):[];
var c1=chips('Assuntos ligados',as,6),c2=chips('IDs afetados',s.ids,6);
if(c1)li.append(c1);
if(c2)li.append(c2);
var l=link(a.fonte);
if(l){var w=el('div','nx-tags');w.append(l);li.append(w)}
ol.append(li);
});
nodes.push(ol);
if(alerts.length>shown){var btn=el('button','nx-btn nx-more-btn','Mostrar mais');btn.type='button';btn.onclick=function(){shown+=8;renderFeed(false)};nodes.push(btn)}
}
body.classList.toggle('nx-anim',!!anim&&!reduce);
body.replaceChildren.apply(body,nodes);
if(anim&&!reduce)Array.prototype.forEach.call(body.querySelectorAll('b[data-to]'),countUp);
}
function renderLog(anim){
var body=$('nxLogBody'),jobs=state.jobs,src=state.src,nodes=[];
nodes.push(el('h3','nx-sub','Varreduras recentes'));
if(!jobs.length)nodes.push(el('div','nx-empty','Nenhuma varredura registrada.'));
else{
var ul=el('ul','nx-lgs');
jobs.forEach(function(j,i){
var li=el('li','nx-lg');li.setAttribute('data-s',j.estado);li.style.setProperty('--i',i);
var top=el('div','nx-lg-top');
top.append(el('span','nx-badge2 s-'+j.estado,JOB[j.estado]||j.estado),el('time','',fmt(j.solicitado_em)),el('b','nx-lg-n',j.validas+'/'+j.total));
li.append(top);
var bar=el('div','nx-lg-bar'),fill=el('i');fill.style.width=(j.total?Math.round(j.validas/j.total*100):0)+'%';bar.append(fill);li.append(bar);
var bits=[],d=dur(j.iniciado_em,j.concluido_em);
if(d)bits.push('Duração '+d);
if(j.falhas>0)bits.push(j.falhas+(j.falhas>1?' falhas':' falha'));
if(j.alteracoes>0)bits.push(j.alteracoes+(j.alteracoes>1?' possíveis alterações':' possível alteração'));
if(!bits.length&&j.estado==='complete')bits.push('Sem falhas ou alterações');
if(bits.length)li.append(el('div','nx-mu nx-lg-sub',bits.join(' · ')));
ul.append(li);
});
nodes.push(ul);
}
nodes.push(el('h3','nx-sub','Últimas coletas por fonte'));
var recent=src.filter(function(r){return r.ultima_auto}).sort(function(a,b){return Date.parse(b.ultima_auto)-Date.parse(a.ultima_auto)}).slice(0,6);
if(!recent.length)nodes.push(el('div','nx-empty','Nenhuma coleta automática registrada.'));
else{
var rs=el('ul','nx-rss');
recent.forEach(function(r,i){
var li=el('li','nx-rs');li.setAttribute('data-s',r.estado_auto||'');li.style.setProperty('--i',i);
li.append(el('i'),el('span','',r.titulo||r.cod),el('small','',(EST[r.estado_auto]||r.estado_auto||'—')+' · '+ago(r.ultima_auto)));
rs.append(li);
});
nodes.push(rs);
}
body.classList.toggle('nx-anim',!!anim&&!reduce);
body.replaceChildren.apply(body,nodes);
}
async function fail(){
var authenticated=await token();
state=null;first=true;
var msg=authenticated?'Atualizações indisponíveis no momento.':'Entre na sua conta para ver as atualizações.';
['nxFeedBody','nxLogBody'].forEach(function(id){var b=$(id);if(b)b.replaceChildren(el('p','nx-mu',msg))});
}
function load(){
if(document.hidden||loading||!ensure())return;
loading=true;
Promise.all([
get('nexus_alertas_painel',{select:'consulta,cod,criado_em,diferencas,titulo,fonte,conferido_em',order:'criado_em.desc,consulta.desc',limit:'30'}),
get('nexus_status_geral',{select:'cod,titulo,tipo,disciplina,assuntos,ultima_auto,estado_auto,link_pendente',programada:'eq.true',order:'cod'}),
get('nexus_varredura_status',{select:'*',order:'solicitado_em.desc',limit:'10'})
]).then(function(r){
state={alerts:r[0],src:r[1],jobs:r[2]};
renderFeed(first);renderLog(first);first=false;
}).catch(fail).finally(function(){loading=false});
}
load();
setInterval(function(){if(!document.hidden)load()},60000);
document.addEventListener('visibilitychange',function(){if(!document.hidden)load()});
})();
