const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('nexus.js','utf8'),html=fs.readFileSync('nexus.html','utf8');
class E{constructor(){this.children=[];this.attrs={};this._text='';this.disabled=false;this.hidden=false;this.open=false}set textContent(v){this._text=String(v);this.children=[]}get textContent(){return this._text+this.children.map(x=>x.textContent).join(' ')}append(...a){this.children.push(...a)}replaceChildren(...a){this._text='';this.children=a}setAttribute(k,v){this.attrs[k]=v}querySelector(){if(!this.span)this.span=new E;return this.span}}
const ids=['nxScan','nxScanMessage','nxScanTime','nxProgress','nxProgressBar','nxProgressText','nxReconnect','nxInfo','nxAlertCount','nxAlertTabs','nxPending','nxReviewed','nxList','nxPages','nxPrev','nxNext','nxPageText','nxAndroid','nxAndroidStatus'];
const now=new Date().toISOString(), base=Array.from({length:31},(_,i)=>({cod:'X'+i,titulo:'Fonte '+i,ultima_valida:now,ultima_auto:now,estado_auto:'BASELINE'}));
const job=(estado,n=0,v=0)=>({id:'test',estado,total:31,processadas:n,validas:v,falhas:n-v,alteracoes:0,solicitado_em:now,iniciado_em:['running','complete','partial'].includes(estado)?now:null,concluido_em:['complete','partial'].includes(estado)?now:null});
const alert={consulta:'test-alert',titulo:'Norma fictícia',cod:'LI-03',criado_em:now,fonte:'https://www.example.com/',conferido_em:null,diferencas:{escopo:'documento_integral',ids:['#002'],trecho_anterior:'<script>falso</script>',trecho_atual:'exemplo'}};
async function setup(mode){
 let state=mode==='queued'?job('queued'):mode==='running'?job('running',15,14):mode==='partial'?job('partial',29,27):mode==='complete'?job('complete',31,31):mode==='invalid'?job('complete',5,5):null;
 let alerts=mode==='alert'?[{...alert}]:[],posts=[],dispatches=[],gets=[],nodes=Object.fromEntries(ids.map(k=>[k,new E])),st=new E;
 const fetch=async(u,o)=>{
  if(u.pathname==='/functions/v1/nexus-dispatch'){dispatches.push(JSON.parse(o.body).id);return {ok:true,json:async()=>({estado:'credencial_pendente'})}}
  const path=u.pathname.split('/rest/v1/')[1];let rows=[];
  if(o.method==='POST'){posts.push(path);if(path==='rpc/nexus_solicitar_varredura'){state=job('queued');return {ok:true,json:async()=>({resultado:'aceita',id:'test',estado:'queued'})}}if(path==='nexus_alertas_conferidos'){alerts[0].conferido_em=now;return {ok:true}}throw Error('unexpected write')}
  gets.push(path);
  if(mode==='offline')throw Error('network');
  if(path==='nexus_status_geral')rows=mode==='noowner'?[]:base;
  if(path==='nexus_varredura_status')rows=state?[state]:[];
  if(path==='nexus_alertas_painel')rows=alerts.filter(x=>u.searchParams.get('conferido_em')==='is.null'?!x.conferido_em:!!x.conferido_em);
  return {ok:true,headers:{get:()=> '0-0/'+rows.length},json:async()=>rows}
 };
 const doc={getElementById:k=>nodes[k],querySelector:()=>st,createElement:()=>new E,addEventListener(){}};
 vm.runInNewContext(src,{document:doc,window:{MO_CONFIG:{url:'https://test.supabase.co',publishableKey:'test'},supabase:{createClient:()=>({auth:{getSession:async()=>({data:{session:mode==='noauth'?null:{access_token:'TEST'}},error:null})}})},addEventListener(){}},localStorage:{getItem:()=>mode==='noauth'?null:JSON.stringify({access_token:'TEST'})},URL,Intl,Date,AbortController,fetch,setTimeout:()=>0,clearTimeout:()=>{}});
 await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
 return {nodes,st,posts,gets,alerts,dispatches};
}
(async()=>{let n=0;function c(name,ok){assert.ok(ok,name);n++}
 const idle=await setup('idle');c('idle enabled',!idle.nodes.nxScan.disabled);c('real counts',idle.nodes.nxInfo.textContent.includes('Última consulta válida'));c('read only initial',idle.posts.length===0);await idle.nodes.nxScan.onclick();c('actual RPC requested',idle.posts[0]==='rpc/nexus_solicitar_varredura');c('queued after ack',!idle.nodes.nxScan.disabled&&idle.nodes.nxAndroid.attrs['data-scan']==='idle');await idle.nodes.nxScan.onclick();c('repeat follows existing request without duplicate POST',idle.posts.length===1);c('direct dispatch called for persistent request',idle.dispatches.length===2&&idle.dispatches.every(x=>x==='test'));c('missing secret is explicit',idle.nodes.nxScanMessage.textContent.includes('aguarda configuração'));
 const queued=await setup('queued');c('queued no false scan',queued.nodes.nxProgressBar.value===0&&queued.nodes.nxAndroid.attrs['data-scan']==='idle');
 const running=await setup('running');c('running actual progress',running.nodes.nxProgressBar.value===15&&running.nodes.nxAndroid.attrs['data-scan']==='running'&&!running.nodes.nxScan.disabled);
 const partial=await setup('partial');c('partial not success',partial.nodes.nxScanMessage.textContent.includes('parcial')&&partial.nodes.nxInfo.textContent.includes('27/31'));c('cooldown not silent',!partial.nodes.nxScan.disabled);
 const complete=await setup('complete');c('complete verified',complete.nodes.nxProgressBar.value===31&&complete.nodes.nxScanMessage.textContent.includes('Nenhuma alteração'));
 for(const mode of ['offline','invalid','noowner','noauth']){const x=await setup(mode);c(mode+' no fake state',!x.nodes.nxScan.disabled&&x.nodes.nxAndroid.attrs['data-health']==='unknown'&&x.nodes.nxAlertCount.textContent==='—')}
 const reconnect=await setup('offline');await reconnect.nodes.nxScan.onclick();c('reconnect is read only',reconnect.posts.length===0&&reconnect.dispatches.length===0);
 const a=await setup('alert');c('pending count',a.nodes.nxAlertCount.textContent==='1 pendentes');c('literal unsafe text',a.nodes.nxList.textContent.includes('<script>falso</script>'));c('alert signal',a.nodes.nxAndroid.attrs['data-health']==='alert');const card=a.nodes.nxList.children[0],actions=card.children.at(-1);await actions.children.at(-1).onclick();c('ack real post',a.posts[0]==='nexus_alertas_conferidos');c('pending cleared',a.nodes.nxAlertCount.textContent==='0 pendentes');await a.nodes.nxReviewed.onclick();await new Promise(r=>setImmediate(r));c('review preserved',a.nodes.nxList.textContent.includes('Conferido em'));
 c('no redundant panels',!html.includes('nxHistoryFold')&&!html.includes('nxNormFold')&&!html.includes('nxCov')&&!html.includes('nx-gauges'));c('robot preserved',html.includes('nexus-policial.svg?v=3')&&html.includes('nexus-robo2.js?v=r1'));c('three blocks',html.includes('nxScan')&&html.includes('Informações')&&html.includes('Alertas'));
 c('queue clock',!queued.nodes.nxScanTime.hidden&&queued.nodes.nxScanTime.textContent.includes('Checagem prevista'));c('running clock',!running.nodes.nxScanTime.hidden&&running.nodes.nxScanTime.textContent.includes('Em execução há'));c('completed actual timing',!complete.nodes.nxScanTime.hidden&&complete.nodes.nxScanTime.textContent.includes('Total:'));console.log('COMMAND_UI_PASS: '+n+' verificações');
})().catch(e=>{console.error(e);process.exitCode=1});