const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const s=fs.readFileSync('nexus.js','utf8'),html=fs.readFileSync('nexus.html','utf8'),specs=JSON.parse(fs.readFileSync('nexus-sentinel/registry-v1.json','utf8'));
class E{constructor(){this.children=[];this.attrs={};this.style={setProperty(){}};this.classList={toggle:()=>true};this._text=''}set textContent(v){this._text=String(v);this.children=[]}get textContent(){return this._text+this.children.map(x=>x.textContent).join(' ')}append(...a){this.children.push(...a)}replaceChildren(){this.children=[];this._text=''}setAttribute(k,v){this.attrs[k]=v}querySelector(){return new E}}
const w={};vm.runInNewContext(fs.readFileSync('base.js','utf8'),{window:w});const base=w.MO_BASE;
async function run(mode){
 const nodes={};for(const k of ['nxReset','nxAndroid','nxAndroidStatus','nxSchedule','nxCovered','nxHistorySummary','nxNormSummary','nxPrincipal','nxStats','nxLog','nxList','nxHistory','nxNorm','nxCov'])nodes[k]=new E;
 nodes.nxCovered.parentNode=nodes.nxPrincipal.parentNode=new E;const st=new E,requests=[],now=new Date().toISOString();
 const cat=[{cod:'LI-01',titulo:'Estatuto',tipo:'principal',disciplina:'Legislação Institucional',programada:true,modo:'legacy',assuntos:['#001','#060','#061','#062','#063','#064'],ultima_valida:now,ultima_auto:now,estado_auto:'SEM_ALTERACAO',fonte_url:'https://leis.alesc.sc.gov.br/'},...specs.map(x=>({cod:x.cod,titulo:x.titulo,tipo:'principal',disciplina:x.disciplina,programada:x.mode==='daily',modo:x.mode,assuntos:x.ids,ultima_valida:mode==='partial'&&x.cod==='DC-01'?null:now,ultima_auto:x.mode==='daily'?(mode==='stale'?new Date(Date.now()-40*3600000).toISOString():now):null,estado_auto:mode==='failure'&&x.cod==='DP-01'?'FALHA':'BASELINE',fonte_url:x.url}))];
 const fetch=async(u,o)=>{requests.push({u:String(u),o});let rows=[],total;const table=u.pathname.split('/').at(-1);
 if(mode==='error'&&table==='nexus_alertas')return {ok:false,status:503};
 if(table==='nexus_status_geral')rows=mode==='noowner'?[]:cat;
 if(table==='nexus_versoes'){rows=[{hash:'a'.repeat(64)}];total=mode==='partial'?23:24}
 if(table==='nexus_consultas'){rows=[{cod:'LI-01',estado:'SEM_ALTERACAO',coletado_em:now,fonte:'https://leis.alesc.sc.gov.br/'}];total=24}
 if(table==='nexus_alertas'&&mode==='alert')rows=[{cod:'DP-01',criado_em:now,diferencas:{escopo:'documento_integral',ids:['#007'],trecho_anterior:'<script>teste</script>',trecho_atual:'alterado'}}];
 return {ok:true,headers:{get:()=> '0-0/'+(total??rows.length)},json:async()=>rows};};
 const document={getElementById:k=>nodes[k],querySelector:()=>st,createElement:()=>new E};
 vm.runInNewContext(s,{document,window:{MO_CONFIG:{url:'https://test.supabase.co',publishableKey:'test'},MO_BASE:base},localStorage:{getItem:()=>mode==='noauth'?null:JSON.stringify({access_token:'TEST'})},URL,Intl,Date,fetch});
 await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));return {nodes,st,requests};
}
(async()=>{let n=0;const c=(name,x)=>{assert.ok(x,name);n++};
 c('matrix',base.length===179&&new Set(base.map(x=>x.id)).size===179);
 c('registry',specs.length===23&&new Set(specs.map(x=>x.cod)).size===23&&specs.every(x=>x.ids.every(id=>base.some(y=>y.id===id&&y.disciplina===x.disciplina))));
 const a=await run('ok');c('coverage',a.nodes.nxCovered.textContent==='119/179');c('principal',a.nodes.nxPrincipal.textContent==='24/24');c('schedule excludes reference',a.nodes.nxSchedule.textContent==='22/22');c('read only',a.requests.length===4&&a.requests.every(r=>r.o.method==='GET'&&!r.u.includes('documento')));c('ref label',a.nodes.nxNorm.textContent.includes('Referência documental · sem vigia de novos atos'));c('health',a.nodes.nxAndroid.attrs['data-health']==='ok');
 const partial=await run('partial');c('missing reference',partial.nodes.nxCovered.textContent==='101/179');const fail=await run('failure');c('failure',fail.nodes.nxSchedule.textContent==='21/22'&&fail.nodes.nxAndroid.attrs['data-health']==='attention');const stale=await run('stale');c('stale',stale.nodes.nxAndroid.attrs['data-health']==='attention');
 const alert=await run('alert');c('alert',alert.nodes.nxList.textContent.includes('#007')&&alert.nodes.nxList.textContent.includes('<script>teste</script>'));
 for(const mode of ['error','noowner','noauth']){const x=await run(mode);c(mode,x.nodes.nxCovered.textContent==='—'&&x.nodes.nxAndroid.attrs['data-health']==='unknown')}
 c('preserve robo and folds',html.includes('nexus-robo2.js?v=r1')&&html.includes('nxHistoryFold')&&html.includes('nxNormFold'));c('version',html.includes('nexus.js?v=sentinel10'));
 console.log('NX1_UI_PASS: '+n+' checks');
})().catch(e=>{console.error(e);process.exitCode=1});