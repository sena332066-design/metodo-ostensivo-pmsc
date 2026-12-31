/* ORO - Operacao Redacao Ostensiva: interface do mini curso de leitura. Progresso salvo neste aparelho. */
(function(){
'use strict';
var M=window.ORO_MATRIZ,CAT=window.ORO_CATALOGO||{};
var root=document.getElementById('oro');
if(!M||!root)return;
var KEY='oro_v1_progresso',FS='oro_v1_fonte';
function pad(n){return n<10?'0'+n:''+n}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function fmt(n){return n.toLocaleString('pt-BR')}
var prog={};try{prog=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){prog={}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(prog));return true}catch(e){return false}}
var fs=17;try{fs=parseInt(localStorage.getItem(FS),10)||17}catch(e){}
root.style.setProperty('--oro-fs',fs+'px');
function fonte(d){fs=Math.max(14,Math.min(26,fs+d*2));root.style.setProperty('--oro-fs',fs+'px');try{localStorage.setItem(FS,String(fs))}catch(e){}}
var A=[];
M.modulos.forEach(function(m){for(var i=1;i<=m.n;i++)A.push({id:m.id+'-A'+pad(i),m:m.id,n:i})});
var N=A.length,NM=M.modulos.length,NF=M.fases.length;
function dist(t,c){var b=Math.floor(t/c),r=t-b*c,o=[],i;for(i=0;i<c;i++)o.push(b+(i<r?1:0));return o}
var xpA=dist(M.xpAulas,N),xpM=dist(M.xpModulos,NM),pos={};
A.forEach(function(a,i){pos[a.id]=i});
function done(f,id){return !!(prog[f]&&prog[f][id])}
function cont(f){var n=0;A.forEach(function(a){if(done(f,a.id))n++});return n}
function modN(f,mi){var m=M.modulos[mi],n=0,i;for(i=1;i<=m.n;i++)if(done(f,m.id+'-A'+pad(i)))n++;return n}
function faseOk(f){return cont(f)===N}
function xpFase(f){var x=0;A.forEach(function(a,i){if(done(f,a.id))x+=xpA[i]});M.modulos.forEach(function(m,mi){if(modN(f,mi)===m.n)x+=xpM[mi]});if(faseOk(f))x+=M.fases[f-1].bonus;return x}
function xpMax(f){return M.xpAulas+M.xpModulos+M.fases[f-1].bonus}
function xpTotal(){var x=0,f;for(f=1;f<=NF;f++)x+=xpFase(f);return x}
function xpMaxTotal(){var x=0,f;for(f=1;f<=NF;f++)x+=xpMax(f);return x}
function aberta(f){return f===1||faseOk(f-1)}
function disp(id){return !!(CAT[id]&&CAT[id].f)}
function titulo(a){return (CAT[a.id]&&CAT[a.id].t)||('Aula '+pad(a.n))}
var st={view:'painel',fase:1,aula:null,abertos:{},msg:''};
(function(){var f;for(f=1;f<=NF;f++){st.fase=f;if(!faseOk(f))break}})();
function topo(){
 var d=el('div');
 d.append(el('h1','oro-title','Redação Ostensiva'),el('p','oro-sub','ORO · mini curso de leitura progressiva, com foco na AOCP e na PMSC. '+NM+' módulos, '+N+' aulas propostas, cerca de '+M.min+' minutos por aula.'));
 return d;
}
function det(tit,itens){
 var d=document.createElement('details');d.className='oro-mod';
 var s=document.createElement('summary');s.append(el('span','oro-mt',tit));d.append(s);
 var ul=el('ul','oro-lista');itens.forEach(function(x){ul.append(el('li',null,x))});
 var b=el('div','oro-mb');b.append(ul);d.append(b);return d;
}
function painel(){
 root.append(topo());
 if(window.MO_PN)window.MO_PN.mount(root);
 var tl=0,f;for(f=1;f<=NF;f++)tl+=cont(f);
 var pct=Math.round(tl/(N*NF)*100),nd=0;
 A.forEach(function(a){if(disp(a.id))nd++});
 var c=el('section','oro-card');c.append(el('h2',null,'Seu progresso'));
 var s=el('div','oro-stats');
 [[tl+'/'+(N*NF),'Leituras'],[fmt(xpTotal())+'/'+fmt(xpMaxTotal()),'XP do curso'],[nd+'/'+N,'Aulas disponíveis']].forEach(function(p){var b=el('div','oro-stat');b.append(el('b',null,p[0]),el('span',null,p[1]));s.append(b)});
 var bar=el('div','oro-bar'),bi=el('i');bi.style.width=pct+'%';bar.append(bi);
 c.append(s,bar,el('p','oro-note',pct+'% do curso concluído. O XP mede progresso de leitura, não domínio do conteúdo.'));
 root.append(c);
 var fc=el('section','oro-card');
 fc.append(el('h2',null,'Fases'),el('p','oro-note','O mesmo conteúdo é lido três vezes. A fase seguinte abre quando a anterior é concluída.'));
 var fl=el('div','oro-fases');
 M.fases.forEach(function(F){
  var n=F.id,ok=aberta(n),b=el('button','oro-fase');
  b.type='button';b.disabled=!ok;b.setAttribute('aria-pressed',st.fase===n?'true':'false');
  var hx=el('span','oro-hex',faseOk(n)?'✓':String(n));
  hx.style.setProperty('--c',faseOk(n)?F.cor:(ok?'#1f6a82':'#1c3a47'));
  hx.style.setProperty('--tc',faseOk(n)?'#02171a':'#cfeaf2');
  var t=el('span','t');
  t.append(el('b',null,'Fase '+F.rom+' · '+F.nome),el('small',null,ok?(cont(n)+'/'+N+' aulas · '+fmt(xpFase(n))+'/'+fmt(xpMax(n))+' XP'):'Bloqueada: conclua a fase anterior'));
  var md=el('span','oro-medal'+(faseOk(n)?' ok':''),F.medalha);md.style.setProperty('--mc',F.cor);
  b.append(hx,t,md);
  b.addEventListener('click',function(){st.fase=n;paint()});
  fl.append(b);
 });
 fc.append(fl);root.append(fc);
 var mc=el('section','oro-card');
 mc.append(el('h2',null,'Módulos · Fase '+M.fases[st.fase-1].rom));
 M.modulos.forEach(function(m,mi){
  var d=document.createElement('details');d.className='oro-mod';
  if(st.abertos[m.id])d.open=true;
  d.addEventListener('toggle',function(){st.abertos[m.id]=d.open});
  var sm=document.createElement('summary');
  var full=modN(st.fase,mi)===m.n;
  var idb=el('b','oro-id'+(full?' full':'')),ids=el('span',null,m.id.slice(1));idb.append(ids);
  sm.append(idb,el('span','oro-mt',m.t),el('span','oro-ct',modN(st.fase,mi)+'/'+m.n));
  d.append(sm);
  var body=el('div','oro-mb');
  body.append(el('p','oro-note','Bônus do módulo: +'+xpM[mi]+' XP ao concluir todas as aulas desta fase.'));
  var rows=A.filter(function(x){return x.m===m.id});
  var algum=rows.some(function(x){return disp(x.id)});
  if(!algum){
   body.append(el('p','oro-prod',rows.length+' aulas em produção · '+rows[0].id+' a '+rows[rows.length-1].id));
  }else{
   rows.forEach(function(a){
    var r=el('div','oro-aula'),lida=done(st.fase,a.id),dp=disp(a.id);
    r.append(el('span','oro-aid',a.id),el('span','oro-at',titulo(a)),el('span','oro-chip '+(lida?'lida':dp?'disp':'prod'),lida?'Lida':dp?'Disponível':'Em produção'));
    if(dp){
     var bt=el('button','oro-btn',lida?'Reler':'Ler');bt.type='button';
     bt.addEventListener('click',function(){st.aula=a.id;st.view='leitor';st.msg='';paint();window.scrollTo(0,0)});
     r.append(bt);
    }
    body.append(r);
   });
  }
  d.append(body);mc.append(d);
 });
 root.append(mc);
 var rc=el('section','oro-card oro-rc');
 rc.append(det('Regras do curso',[
  'O XP só vem de conclusão de leitura: uma concessão por aula e por fase. Reler fora disso não dá XP.',
  'A fase seguinte só abre quando todas as aulas da anterior estiverem lidas.',
  'Sem metas diárias, sem ranking, sem perda de XP por inatividade e sem cronômetro obrigatório.',
  'O curso de leitura não contém exercícios ou quizzes. O Professor Nexus é uma área separada e não concede XP de leitura.',
  'XP e medalhas mostram progresso de leitura, não domínio da redação.',
  'Seu progresso fica salvo neste aparelho. O XP do ORO ainda não soma nas Graduações.'
 ]),det('Para o autor das aulas',[
  'Cada aula é um arquivo HTML só com o corpo do texto, em oro/aulas/, com o ID no nome (ex.: M03-A01.html).',
  'Registre a aula em oro-catalogo.js com o ID, o título e o caminho do arquivo.',
  'Aula sem registro aparece como Em produção.',
  'Tamanho de referência: 6.000 a 8.000 caracteres (cerca de 10 minutos de leitura).'
 ]));
 root.append(rc);
}
/* Conteúdo editorial inerte: reconstruir somente marcações permitidas, sem HTML ativo. */
function safeLesson(html){
 var tags=new Set(['P','H2','H3','H4','STRONG','B','EM','I','DIV','SECTION','UL','OL','LI','BLOCKQUOTE','BR','TABLE','THEAD','TBODY','TR','TH','TD','A']);
 var classes=new Set(['oro-reading-card','oro-reading-summary','oro-note']);
 var tpl=document.createElement('template'),out=document.createDocumentFragment();
 tpl.innerHTML=String(html);
 function copy(n,parent){
  if(n.nodeType===3){parent.append(document.createTextNode(n.textContent));return}
  if(n.nodeType!==1||n.namespaceURI!=='http://www.w3.org/1999/xhtml'||!tags.has(n.tagName))return;
  var x=document.createElement(n.tagName),c=(n.getAttribute('class')||'').split(/\s+/).filter(function(v){return classes.has(v)});
  if(c.length)x.className=c.join(' ');
  var label=n.getAttribute('aria-label');if(label!==null)x.setAttribute('aria-label',label);
  if(n.tagName==='A'){try{var u=new URL(n.getAttribute('href'));if(['https://www.planalto.gov.br','https://planalto.gov.br','https://www2.camara.leg.br','https://normas.leg.br'].includes(u.origin)&&!u.username&&!u.password){x.href=u.href;x.target='_blank';x.rel='noopener noreferrer'}}catch(e){}}
  Array.from(n.childNodes).forEach(function(k){copy(k,x)});parent.append(x);
 }
 Array.from(tpl.content.childNodes).forEach(function(n){copy(n,out)});
 if(!out.textContent.trim())throw Error('Aula vazia');
 return out;
}
async function fetchLesson(id){
 if(!/^M\d{2}-A\d{2}$/.test(id)||CAT[id]?.f!=='oro/aulas/'+id+'.html')throw Error('Caminho de aula inválido');
 var u=new URL(CAT[id].f,location.href);
 if(u.origin!==location.origin)throw Error('Origem inválida');
 var response=await fetch(u.href,{cache:'no-cache',redirect:'error',credentials:'same-origin'});
 if(!response.ok||response.url!==u.href)throw Error('Aula indisponível');
 return safeLesson(await response.text());
}

function leitor(){
 var id=st.aula,a=A[pos[id]],F=M.fases[st.fase-1];
 var top=el('div','oro-top'),back=el('button','oro-btn','← Painel');
 back.type='button';back.addEventListener('click',function(){st.view='painel';paint();window.scrollTo(0,0)});
 var fz=el('div','oro-fz'),mn=el('button','oro-btn','A−'),mx=el('button','oro-btn','A+');
 mn.type='button';mx.type='button';
 mn.addEventListener('click',function(){fonte(-1)});mx.addEventListener('click',function(){fonte(1)});
 fz.append(mn,mx);top.append(back,fz);root.append(top);
 var h=el('div','oro-card');
 h.append(el('p','eyebrow',id+' · Fase '+F.rom),el('h1','oro-title oro-t2',titulo(a)));
 root.append(h);
 var box=el('article','oro-leitura','Carregando aula…');root.append(box);
 fetchLesson(id).then(function(fragment){if(!box.isConnected)return;box.replaceChildren(fragment);if(cb)cb.disabled=false}).catch(function(){if(box.isConnected)box.textContent='Não foi possível abrir esta aula agora. Volte ao painel e tente novamente.'});
 var ft=el('div','oro-card');
 if(st.msg)ft.append(el('p','oro-ok',st.msg));
 if(done(st.fase,id)){
  ft.append(el('p','oro-ok','Leitura desta aula confirmada na Fase '+F.rom+'.'));
 }else{
  var cb=el('button','primary oro-conf','Confirmar leitura');cb.type='button';cb.disabled=true;
  cb.addEventListener('click',function(){
   if(cb.disabled||done(st.fase,id)||!aberta(st.fase))return;
   var antes=xpTotal();
   (prog[st.fase]=prog[st.fase]||{})[id]=Date.now();
   if(!save()){delete prog[st.fase][id];ft.prepend(el('p','oro-note','Não foi possível salvar a leitura neste aparelho. Tente novamente.'));return}
   st.msg='Leitura registrada. +'+(xpTotal()-antes)+' XP.'+(faseOk(st.fase)?' Fase '+F.rom+' concluída: medalha '+F.medalha+'.':'');
   paint();
  });
  ft.append(cb,el('p','oro-note','A confirmação é só um registro de leitura. Não há prova nem correção.'));
 }
 var nx=null,k;for(k=pos[id]+1;k<N;k++){if(disp(A[k].id)){nx=A[k];break}}
 if(nx){
  var nb=el('button','oro-btn oro-next','Próxima aula: '+nx.id);nb.type='button';
  nb.addEventListener('click',function(){st.aula=nx.id;st.msg='';paint();window.scrollTo(0,0)});
  ft.append(nb);
 }
 root.append(ft);
}
function paint(){window.MO_PN?.dispose();root.replaceChildren();if(st.view==='leitor'&&st.aula)leitor();else painel()}
paint();
})();
