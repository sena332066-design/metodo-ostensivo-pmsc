/* PTH: banco exclusivamente fictício. Sem SDK remoto e sem escrita em produção. */
(()=>{
'use strict';
const modes=['normal','ref','rec'];
const mode=new URLSearchParams(location.search).get('mode')||'normal';
if(!modes.includes(mode))throw Error('Modo de laboratório inválido.');
const q={id:'synthetic-question',subject:'#023',tipo:'A',n:1,banco:'principal',stem:'Demonstração: escolha a alternativa A para acertar ou outra para testar a recuperação. Nenhum resultado tem valor pedagógico.',alts:['Apenas I.','Apenas II.','Uma alternativa de comprimento superior a oitenta e cinco caracteres para conferir a quebra de linha, o espaço de leitura e o alinhamento dos controles sem invadir o texto.','Apenas III.','Apenas IV.'],gab:0,comment:'Comentário sintético para testar a resolução imediata.',art:'Fixture',tag:'Teste visual'};
const fixture=mode==='ref'?{...q,id:'synthetic-ref',n:101,banco:'reforco'}:q;
  const bank=mode==='rec'?Array.from({length:20},(_,i)=>({...fixture,id:'synthetic-recovery-'+i,n:i+1})): [fixture];
  const tables={mo_questions:bank,mo_attempts:[],mo_state:[{records:[],version:1}],mo_recuperacao:mode==='rec'?bank.map(x=>({question_id:x.id,subject:x.subject,pendente:true,tag:x.tag})):[],mo_reforco_pendente:mode==='ref'?[{question_id:fixture.id,subject:fixture.subject,tag:fixture.tag}]:[],mo_reforco_necessidade:mode==='ref'?[{subject:fixture.subject,tag:fixture.tag,necessidades:20}]:mode==='normal'?[{subject:fixture.subject,tag:fixture.tag,necessidades:28}]:[],mo_game_state:[],mo_game_medals:[],mo_game_events:[]};
  window.__pthMockCalls=[];
  const cl={auth:{getSession:async()=>({data:{session:{user:{id:'pth-demo-'+mode}}}}),getUser:async()=>({data:{user:{id:'pth-demo-'+mode}}})},
    from(table){let rows=[...(tables[table]||[])];let count=rows.length;
      const result=()=>({data:rows,count,error:null});
      const chain={select(){return chain},order(){return chain},eq(k,v){rows=rows.filter(r=>r[k]===v);return chain},in(k,vs){rows=rows.filter(r=>vs.includes(r[k]));return chain},
       range(a,b){count=rows.length;rows=rows.slice(a,b+1);return Promise.resolve(result())},
       maybeSingle:async()=>({data:rows[0]||null,error:null}),
       then(ok,bad){return Promise.resolve(result()).then(ok,bad)}};
      return chain},
    rpc:async(name,args)=>{window.__pthMockCalls.push({name,args});return {data:null,error:{message:'RPC bloqueada no ambiente sintético'}}}};
  window.supabase={createClient:()=>cl};window.MO_SESSION_CLIENT=cl;
window.MO_CONFIG=Object.freeze({url:'https://invalid.example',publishableKey:'synthetic-only'});
Object.defineProperty(window,'MO_LAB_MODE',{value:mode,writable:false});
})();
