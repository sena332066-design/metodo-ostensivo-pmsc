const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
class E{constructor(){this.children=[];this.attrs={};this.style={setProperty(){}};this.classList={toggle:()=>true};this._text=''}set textContent(v){this._text=String(v);this.children=[]}get textContent(){return this._text+this.children.map(x=>x.textContent).join(' ')}append(...a){this.children.push(...a)}replaceChildren(){this.children=[];this._text=''}setAttribute(k,v){this.attrs[k]=v}querySelector(){return new E}}
const codes=['LI-01','LI-03','LI-04','LI-05','LI-06','LI-07','LI-08','LI-09','LI-13','LI-14'];
const id=(n)=>'#'+String(n).padStart(3,'0');
const base=[1,60,61,62,63,64,2,3,9,10,11,12,65].map(n=>({id:id(n),disciplina:'Legislação Institucional'}));
const map={'LI-01':[1,60,61,62,63,64],'LI-02':[65],'LI-03':[2],'LI-04':[11],'LI-05':[9],'LI-06':[12],'LI-07':[10],'LI-08':[3],'LI-09':[10]};
async function run(mode){
 const nodes={};for(const k of ['nxReset','nxAndroid','nxAndroidStatus','nxSchedule','nxCovered','nxHistorySummary','nxNormSummary','nxPrincipal','nxStats','nxLog','nxList','nxHistory','nxNorm','nxCov'])nodes[k]=new E;
 nodes.nxCovered.parentNode=nodes.nxPrincipal.parentNode=new E;const st=new E,requests=[],now=new Date().toISOString();
 const cat=Array.from({length:23},(_,i)=>{const cod='LI-'+String(i+1).padStart(2,'0'),programada=codes.includes(cod),has=programada&&!(mode==='partial'&&cod==='LI-07');return {cod,titulo:cod,tipo:i<9?'principal':i===19?'historica':'ligada',assuntos:(map[cod]||[]).map(id),ligada_a:[],programada,ultima_valida:has?now:null,ultima_auto:has?(mode==='stale'?new Date(Date.now()-40*3600000).toISOString():now):null,estado_auto:has?(mode==='failure'&&cod==='LI-07'?'FALHA':'BASELINE'):null,fonte_url:'https://leis.alesc.sc.gov.br/'}});
 const fetch=async(u,o)=>{requests.push({u:String(u),o});let rows=[],total;const table=u.pathname.split('/').at(-1);
 if(mode==='error'&&table==='nexus_alertas')return {ok:false,status:503};
 if(table==='nexus_status_institucional')rows=mode==='noowner'?[]:cat;
 if(table==='nexus_versoes'){rows=[{hash:'a'.repeat(64)}];total=mode==='partial'?9:10}
 if(table==='nexus_consultas'){rows=[{cod:'LI-01',estado:'SEM_ALTERACAO',coletado_em:now,fonte:'https://leis.alesc.sc.gov.br/'}];total=11}
 if(table==='nexus_alertas'&&mode==='alert')rows=[{cod:'LI-13',criado_em:now,diferencas:{escopo:'documento_integral',ids:['#011'],trecho_anterior:'<script>teste</script>',trecho_atual:'alterado'}}];
 return {ok:true,headers:{get:()=> '0-0/'+(total??rows.length)},json:async()=>rows};};
 const document={getElementById:k=>nodes[k],querySelector:()=>st,createElement:()=>new E};
 vm.runInNewContext(fs.readFileSync('nexus.js','utf8'),{document,window:{MO_CONFIG:{url:'https://test.supabase.co',publishableKey:'test'},MO_BASE:base},localStorage:{getItem:()=>mode==='noauth'?null:JSON.stringify({access_token:'TEST'})},URL,Intl,Date,fetch});
 await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));return {nodes,st,requests};
}
(async()=>{let n=0;const check=(name,x)=>{assert.ok(x,name);n++};
 const a=await run('ok');check('coverage',a.nodes.nxCovered.textContent==='12/13');check('principal',a.nodes.nxPrincipal.textContent==='8/9');check('schedule',a.nodes.nxSchedule.textContent==='10/10');check('versions',a.nodes.nxStats.children[0].children[0].textContent==='Versões'&&a.nodes.nxStats.children[0].children[1].textContent==='10');check('catalog',a.nodes.nxNormSummary.textContent==='23 normas · 9 principais');check('health',a.nodes.nxAndroid.attrs['data-health']==='ok');check('federal included',a.requests.some(r=>r.u.includes('LI-03'))&&a.nodes.nxLog.textContent.includes('Câmara'));check('read only',a.requests.length===4&&a.requests.every(r=>r.o.method==='GET'&&!r.u.includes('documento')));check('history code',a.nodes.nxHistory.textContent.includes('LI-01 · Sem diferença textual'));await a.nodes.nxReset.onclick();check('refresh',a.requests.length===8);
 const partial=await run('partial');check('both required',partial.nodes.nxCovered.textContent==='11/13'&&partial.nodes.nxPrincipal.textContent==='7/9');check('pending',partial.nodes.nxSchedule.textContent==='9/10'&&partial.nodes.nxAndroid.attrs['data-health']==='attention');
 const fail=await run('failure');check('failure',fail.nodes.nxSchedule.textContent==='9/10'&&fail.nodes.nxAndroid.attrs['data-health']==='attention');const stale=await run('stale');check('stale',stale.nodes.nxSchedule.textContent==='0/10'&&stale.nodes.nxAndroid.attrs['data-health']==='attention');
 const alert=await run('alert');check('document alert',alert.nodes.nxList.textContent.includes('#011')&&alert.nodes.nxList.textContent.includes('<script>teste</script>')&&alert.nodes.nxAndroid.attrs['data-health']==='alert');
 for(const mode of ['error','noowner','noauth']){const x=await run(mode);check(mode+' unknown',x.nodes.nxCovered.textContent==='—'&&x.nodes.nxAndroid.attrs['data-health']==='unknown')}
 const html=fs.readFileSync('nexus.html','utf8');check('V3 retained',html.includes('nexus-robo2.js?v=r1'));check('folds retained',html.includes('nxHistoryFold')&&html.includes('nxNormFold'));check('version',html.includes('nexus.js?v=sentinel06'));console.log('PASS: '+n+' federal UI checks');
})().catch(e=>{console.error(e);process.exitCode=1});