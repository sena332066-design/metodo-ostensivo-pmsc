// Testa a função idêntica à da candidata, sem rede ou dados oficiais.
const assert=require('node:assert/strict');
async function allPages(makeQuery,key){
 const out=[],seen=new Set();let expected=null;
 for(;;){
  const first=expected===null;
  const result=await makeQuery(first?{count:'exact'}:{}).range(out.length,out.length+499);
  if(result.error)throw Error(result.error.message||'Falha de leitura.');
  const rows=result.data;
  if(!Array.isArray(rows))throw Error('Resposta de paginação inválida.');
  if(first){expected=result.count;if(!Number.isSafeInteger(expected)||expected<0)throw Error('Total indisponível. Recarregue os dados.');}
  for(const row of rows){const k=key(row);if(seen.has(k))throw Error('Dados mudaram durante a leitura. Recarregue.');seen.add(k);out.push(row);}
  if(out.length===expected)return out;
  if(out.length>expected||rows.length===0)throw Error('Total divergente durante a leitura. Recarregue.');
 }
}
(async()=>{let ntests=0;for(const n of [0,1,276,499,500,501,1000,1001,16001])for(const cap of [250,500]){const rows=Array.from({length:n},(_,id)=>({id}));const result=await allPages(o=>({range:async(a,b)=>({data:rows.slice(a,Math.min(b+1,a+cap)),count:o.count?n:null})}),x=>x.id);assert.deepEqual(result,rows);ntests++}for(const mode of ['duplicate','truncated','error','no_count']){await assert.rejects(()=>allPages(o=>({range:async(a,b)=>mode==='error'?{error:{message:'network'}}:mode==='no_count'?{data:[],count:null}:mode==='truncated'?{data:[],count:3}:{data:[{id:1}],count:2}}),r=>r.id));ntests++}console.log(ntests+' testes de paginação aprovados')})().catch(e=>{console.error(e);process.exitCode=1});
