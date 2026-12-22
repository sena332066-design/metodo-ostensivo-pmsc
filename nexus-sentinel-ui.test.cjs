const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('nexus.js','utf8'), html=fs.readFileSync('nexus.html','utf8');
class E{constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.style={setProperty(){}};this.classList={toggle:()=>true};this._text='';}set textContent(x){this._text=String(x);this.children=[]}get textContent(){return this._text+this.children.map(x=>x.textContent).join(' ')}append(...a){this.children.push(...a)}replaceChildren(...a){this._text='';this.children=a}setAttribute(k,v){this.attrs[k]=v}querySelector(){return new E('circle')}}
const base=Array.from({length:13},(_,i)=>({id:'#'+String(i+1).padStart(3,'0'),disciplina:'Legislação Institucional'})).concat([{id:'#099',disciplina:'Português'}]);
const pilot={cod:'LI-01',tipo:'principal',titulo:'Estatuto',assuntos:base.slice(0,6).map(x=>x.id),fonte_url:'https://leis.alesc.sc.gov.br/'};
const cat=[pilot,...Array.from({length:8},(_,i)=>({cod:'LI-'+(i+2),tipo:'principal',titulo:'Norma'})),{cod:'LI-10',tipo:'ligada',titulo:'Relacionada',ligada_a:['LI-01','LI-02']}];
const success={chave:'c1',estado:'BASELINE',coletado_em:'2026-12-22T02:15:59Z',fonte:'https://leis.alesc.sc.gov.br/',hash_atual:'a'.repeat(64)};
async function run(mode){
 const nodes={};for(const k of ['nxReset','nxSchedule','nxCovered','nxAndroid','nxAndroidStatus','nxHistorySummary','nxNormSummary','nxPrincipal','nxStats','nxLog','nxList','nxHistory','nxNorm','nxCov'])nodes[k]=new E('div');
 nodes.nxCovered.parentNode=nodes.nxPrincipal.parentNode=new E('div');const st=new E('span'),requests=[];
 const localStorage={getItem:k=>k==='sb-test-auth-token'&&mode!=='noauth'?JSON.stringify({access_token:'TEST_TOKEN'}):null};
 const fetch=async(u,o)=>{requests.push({u:String(u),o});let rows=[],total;
  const path=u.pathname.split('/').at(-1),p=u.searchParams;
  if(mode==='error'&&path==='nexus_alertas')return {ok:false,status:503};
  if(path==='nexus_normas')rows=mode==='noowner'?[]:cat;
  if(path==='nexus_versoes')rows=mode==='empty'?[]:[{hash:'a'.repeat(64)}];
  if(path==='nexus_consultas')rows=mode==='empty'?[]:p.has('chave')?mode==='noauto'?[]:[{...success,chave:'ALESC-LI01-AUTO-1-1',coletado_em:new Date(Date.now()-(mode==='stale'?40:1)*3600000).toISOString(),estado:mode==='failed'?'FALHA':'SEM_ALTERACAO'}]:p.has('hash_atual')?[success]:mode==='failed'?[{...success,estado:'FALHA',hash_atual:null,erro:'Falha sintética'},success]:[success];
  if(path==='nexus_alertas'&&mode==='alert')rows=[{cod:'LI-01',criado_em:success.coletado_em,diferencas:{artigos:[{artigo:'35',ids:['#064'],antes:'<script>falso</script>',depois:'novo'}]}}];
  total=rows.length;
  return {ok:true,headers:{get:()=>mode==='countfail'?null:'0-0/'+total},json:async()=>rows};
 };
 const document={getElementById:k=>nodes[k],querySelector:()=>st,createElement:t=>new E(t)};
 vm.runInNewContext(source,{document,window:{MO_CONFIG:{url:'https://test.supabase.co',publishableKey:'PUBLIC_TEST'},MO_BASE:base},localStorage,URL,Intl,Date,fetch});
 await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
 return {nodes,st,requests};
}
(async()=>{
 let n=0;function check(label,x){assert.ok(x,label);n++}
 const a=await run('ok');
 check('baseline counts',a.nodes.nxCovered.textContent==='6/13'&&a.nodes.nxPrincipal.textContent==='1/9');
 check('real pilot',a.st.textContent.includes('Última coleta automática válida')&&a.nodes.nxSchedule.textContent==='OK');
 check('zero factual alerts',a.nodes.nxList.textContent.includes('Nenhum alerta registrado'));
 check('date local',a.nodes.nxHistory.textContent.includes('21/12/2026'));
 check('read only',a.requests.length===6&&a.requests.every(x=>x.o.method==='GET'&&x.o.headers.Authorization==='Bearer TEST_TOKEN'));
 check('no private document transfer',a.requests.every(x=>!x.u.includes('documento')));
 check('catalog no duplicates',a.nodes.nxNorm.textContent.split('LI-10 ·').length===2);
 check('button enabled',a.nodes.nxReset.disabled===false);
 await a.nodes.nxReset.onclick();check('refresh no write',a.requests.length===12&&a.requests.every(x=>x.o.method==='GET'));
 for(const mode of ['error','noowner','countfail']){const x=await run(mode);check(mode+' no fake zero',x.nodes.nxCovered.textContent==='—'&&x.nodes.nxList.textContent.includes('não aferido'))}
 const no=await run('noauth');check('noauth no requests',no.requests.length===0&&no.nodes.nxCovered.textContent==='—');
 const empty=await run('empty');check('empty known zero',empty.nodes.nxCovered.textContent==='0/13'&&empty.nodes.nxHistory.textContent.includes('Nenhuma consulta'));
 const failed=await run('failed');check('failed preserves baseline',failed.nodes.nxCovered.textContent==='6/13'&&failed.nodes.nxHistory.textContent.includes('Falha de coleta')&&failed.nodes.nxLog.textContent.includes('FALHA'));
 const alert=await run('alert');check('alert data',alert.nodes.nxList.textContent.includes('#064')&&alert.nodes.nxList.textContent.includes('<script>falso</script>'));
 check('no fake examples',!html.includes('Restaurar exemplos')&&!html.includes('67%')&&!source.includes('const ALERTS'));
 check('no write RPC',!source.includes('/rpc/')&&!source.includes("method:'POST'"));
 check('script ordering',html.indexOf('config.js')<html.indexOf('nexus.js?v=sentinel04-android2')&&html.indexOf('base.js')<html.indexOf('nexus.js?v=sentinel04-android2'));
 const stale=await run('stale');check('stale indicator',stale.nodes.nxSchedule.textContent==='ATRASO'&&stale.st.textContent.includes('atrasada'));
 const noauto=await run('noauto');check('no automatic run',noauto.nodes.nxSchedule.textContent==='—'&&noauto.st.textContent.includes('Aguardando'));
 check('failure health',failed.nodes.nxSchedule.textContent==='ATENÇÃO'&&failed.st.textContent.includes('Falha'));
 check('compact summary',a.nodes.nxHistorySummary.textContent==='1 consulta registrada'&&a.nodes.nxNormSummary.textContent==='10 normas · 9 principais');
 check('unknown summary',no.nodes.nxHistorySummary.textContent.includes('Não aferido'));
 check('android valid',a.nodes.nxAndroid.attrs['data-health']==='ok'&&a.nodes.nxAndroidStatus.textContent==='ÚLTIMA COLETA VÁLIDA');
 check('android unknown',no.nodes.nxAndroid.attrs['data-health']==='unknown');
 check('android alert',alert.nodes.nxAndroid.attrs['data-health']==='alert');
 check('android stale',stale.nodes.nxAndroid.attrs['data-health']==='attention');
 check('android failure',failed.nodes.nxAndroid.attrs['data-health']==='attention');
 console.log('PASS: '+n+' checks — simulated DOM and REST, no database writes');
})().catch(e=>{console.error(e);process.exitCode=1});