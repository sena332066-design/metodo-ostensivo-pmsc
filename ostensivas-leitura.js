(function(){
'use strict';
var root=document.getElementById('oq');if(!root)return;
var client=null,BASE=window.MO_BASE||[],NAME={};
BASE.forEach(function(x){NAME[x.id]=x.assunto});
function cl(){return client||(client=supabase.createClient(window.MO_CONFIG.url,window.MO_CONFIG.publishableKey))}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]})}
function txt(s){return esc(s).replace(/\n/g,'<br>')}
function pad(n,w){return String(n).padStart(w||2,'0')}
function code(q){return q.subject+'-'+q.tipo+'-'+pad(q.n)}
function bat(n){return Math.ceil(n/10)}
function nome(id){return id+(NAME[id]?' \u2014 '+NAME[id]:'')}
var L='ABCDE',ALL=[],SEQ={},F={subject:'',tipo:'',bat:'',banco:'principal',busca:''};
function seqOf(q){return SEQ[q.subject+'|'+q.tipo+'|'+q.n]}
function num(q){var s=seqOf(q);return s?'N\u00ba '+pad(s,4):''}
function buildSeq(){
 SEQ={};
 ALL.filter(function(q){return q.banco==='principal'}).sort(function(a,b){return a.subject<b.subject?-1:a.subject>b.subject?1:a.tipo<b.tipo?-1:a.tipo>b.tipo?1:a.n-b.n}).forEach(function(q,i){SEQ[q.subject+'|'+q.tipo+'|'+q.n]=i+1});
}
var RE=/^(#\d+) \u00b7 Bateria \d+ \u00b7 Tipo ([A-Z]) \u00b7 Quest\u00e3o (\d+)$/;
function patch(){
 if(!ALL.length)return;
 document.querySelectorAll('.eyebrow').forEach(function(e){
  var m=RE.exec(e.textContent.trim());
  if(!m)return;
  var s=SEQ[m[1]+'|'+m[2]+'|'+(+m[3])];
  e.textContent=(s?'N\u00ba '+pad(s,4)+' \u00b7 ':'')+e.textContent.trim()+' \u00b7 C\u00f3d. '+m[1]+'-'+m[2]+'-'+pad(m[3]);
 });
}
function inject(){
 var g=document.querySelector('.oq-grid');
 if(!g||document.getElementById('oqRead'))return;
 var s=document.createElement('section');s.className='card stack';s.id='oqRead';
 s.innerHTML='<h2>Modo leitura</h2><p class="compact muted">Veja todas as quest\u00f5es numeradas, com gabarito e coment\u00e1rio, sem responder e sem afetar o desempenho.</p><button class="button" id="oqReadGo" type="button">Ler quest\u00f5es</button>';
 g.insertAdjacentElement('afterend',s);
 document.getElementById('oqReadGo').onclick=openReader;
}
new MutationObserver(function(){patch();inject()}).observe(document.documentElement,{childList:true,subtree:true,characterData:true});
async function loadAll(){
 if(ALL.length)return;
 var out=[];
 for(var from=0;;from+=1000){
  var r=await cl().from('mo_questions').select('*').order('subject').order('tipo').order('n').range(from,from+999);
  if(r.error)throw Error(r.error.message);
  out=out.concat(r.data);if(r.data.length<1000)break;
 }
 ALL=out;buildSeq();patch();
}
inject();
loadAll().catch(function(){});
function optsSubj(cur){
 var ids=Array.from(new Set(ALL.map(function(q){return q.subject}))).sort();
 return '<option value="">Todos os assuntos</option>'+ids.map(function(v){return '<option value="'+esc(v)+'"'+(v===cur?' selected':'')+'>'+esc(nome(v))+'</option>'}).join('');
}
function opts(list,cur,label){
 return '<option value="">'+label+'</option>'+list.map(function(v){return '<option value="'+esc(v)+'"'+(String(v)===String(cur)?' selected':'')+'>'+esc(v)+'</option>'}).join('');
}
function uniq(k){return Array.from(new Set(ALL.map(function(q){return q[k]}))).filter(function(x){return x!=null}).sort()}
function filtered(){
 var t=F.busca.trim().toLowerCase();
 return ALL.filter(function(q){
  if(F.subject&&q.subject!==F.subject)return false;
  if(F.tipo&&q.tipo!==F.tipo)return false;
  if(F.bat&&String(bat(q.n))!==F.bat)return false;
  if(F.banco&&q.banco!==F.banco)return false;
  if(t){var h=(num(q)+' '+code(q)+' '+q.stem+' '+(q.alts||[]).join(' ')+' '+(q.comment||'')).toLowerCase();if(h.indexOf(t)<0)return false}
  return true;
 });
}
function card(q){
 var alts=(q.alts||[]).map(function(a,j){
  var g=j===q.gab;
  return '<div style="display:flex;gap:10px;padding:8px 10px;margin:6px 0;border-radius:8px;border:1px solid '+(g?'#2e8b57':'#2a2a2e')+';'+(g?'background:rgba(46,139,87,.12)':'')+'"><b>'+L[j]+'</b><div>'+esc(a)+(g?' <b class="green">\u2713 gabarito</b>':'')+'</div></div>';
 }).join('');
 var n=num(q);
 return '<section class="card" style="margin-bottom:12px"><div class="eyebrow">'+(n?esc(n)+' \u00b7 ':'')+'C\u00f3d. '+esc(code(q))+' \u00b7 Bateria '+bat(q.n)+' \u00b7 '+esc(q.banco||'')+'</div><div class="compact muted">'+esc(nome(q.subject))+'</div><div style="line-height:1.6;margin:10px 0">'+txt(q.stem)+'</div>'+alts+'<div class="oq-com"><b>Gabarito: '+L[q.gab]+'.</b> '+txt(q.comment)+'</div></section>';
}
function renderList(){
 var l=filtered();
 document.getElementById('rcount').textContent=l.length+' de '+ALL.length+' quest\u00f5es';
 document.getElementById('rlist').innerHTML=l.length?l.map(card).join(''):'<p class="muted">Nenhuma quest\u00e3o encontrada.</p>';
}
function bind(id,key){
 document.getElementById(id).onchange=function(e){F[key]=e.target.value;renderList()};
}
function headHtml(id,sub){
 return '<div class="oq-head"><div style="display:flex;gap:12px;align-items:flex-start"><button id="rback" class="button" type="button" aria-label="Voltar" style="min-width:44px;font-size:20px;line-height:1">\u2190</button><div><div class="eyebrow">M\u00e9todo Ostensivo \u00b7 BASE 179</div><h1>Modo leitura</h1><p class="viewlabel" id="'+id+'">'+sub+'</p></div></div></div>';
}
async function openReader(){
 root.innerHTML=headHtml('rload','Carregando\u2026');
 document.getElementById('rback').onclick=function(){location.reload()};
 try{await loadAll()}catch(e){root.innerHTML+='<div class="notice">'+esc(e.message)+'</div>';return}
 root.innerHTML=headHtml('rcount','')+
 '<section class="card stack"><select id="fs" aria-label="Assunto">'+optsSubj(F.subject)+'</select><select id="ft" aria-label="Tipo">'+opts(uniq('tipo'),F.tipo,'Todos os tipos')+'</select><select id="fb" aria-label="Bateria">'+opts(['1','2','3'],F.bat,'Todas as baterias')+'</select><select id="fk" aria-label="Banco">'+opts(uniq('banco'),F.banco,'Todos os bancos')+'</select><input id="fq" type="search" placeholder="Buscar por n\u00famero, c\u00f3digo ou texto" value="'+esc(F.busca)+'"></section><div id="rlist" style="margin-top:12px"></div>';
 document.getElementById('rback').onclick=function(){location.reload()};
 bind('fs','subject');bind('ft','tipo');bind('fb','bat');bind('fk','banco');
 document.getElementById('fq').oninput=function(e){F.busca=e.target.value;renderList()};
 renderList();
}
})();
