'use strict';
// Driver injection. All values parameterized; caller supplies a restricted server-side pool.
// No network, credentials, package installation, or connection on import.
function repository(pool){
 if(typeof pool?.query!=='function')throw Error('DB_CONFIG');
 const rows=async(sql,params=[])=>{let x;try{x=await pool.query(sql,params)}catch(e){const known=new Set(['ACCESS_DENIED','WEEKLY_LIMIT','BUDGET_LIMIT','ALREADY_INFLIGHT','IDEMPOTENCY_CONFLICT','PROVIDER_DISABLED','RUBRIC_UNAPPROVED']);if(e?.code==='P0001'&&known.has(e.message))throw Error(e.message);throw Error('DB_ERROR')}if(!Array.isArray(x.rows))throw Error('DB_RESPONSE');return x.rows};
 const single=async(sql,p)=>{const x=await rows(sql,p);if(x.length!==1)throw Error('DB_CARDINALITY');return x[0].value};
 return Object.freeze({
 enabled:a=>single('select exists(select 1 from professor_nexus.members where actor=$1::uuid and enabled) as value',[a]),
 quota:a=>single('select row_to_json(t) as value from professor_nexus.quota($1::uuid) t',[a]),
 history:a=>rows('select * from professor_nexus.history($1::uuid)',[a]),
 reserve:(a,k,f,r,v,c)=>single('select row_to_json(t) as value from professor_nexus.reserve($1::uuid,$2::uuid,$3::text,$4::text,$5::integer,$6::bigint) t',[a,k,f,r,v,c]),
 claim:(a,j)=>single('select professor_nexus.claim($1::uuid,$2::uuid) as value',[a,j]),
 put:(a,j,b,m)=>single('select professor_nexus.image_put($1::uuid,$2::uuid,$3::bytea,$4::text) as value',[a,j,b,m]),
 read:async(a,j)=>{const x=await rows('select body from professor_nexus.image_read($1::uuid,$2::uuid)',[a,j]);if(x.length>1)throw Error('DB_CARDINALITY');return x[0]?.body??null},
 purge:(a,j)=>single('select professor_nexus.image_purge($1::uuid,$2::uuid) as value',[a,j]),
 finish:(a,j,s,c,r)=>single('select professor_nexus.finish($1::uuid,$2::uuid,$3::text,$4::bigint,$5::jsonb) as value',[a,j,s,c,r===null?null:JSON.stringify(r)]),
 erase:(a,j)=>single('select professor_nexus.erase_report($1::uuid,$2::uuid) as value',[a,j]),
 sessionActive:(a,s)=>single('select exists(select 1 from auth.sessions where user_id=$1::uuid and id=$2::uuid and (not_after is null or not_after>now())) as value',[a,s])
 });
}
module.exports={repository};
