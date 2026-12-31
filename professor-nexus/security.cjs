'use strict';
// Single-process bounded limiter. No forwarded IP trust. Production requires distributed edge limiting.
function limiter({limit,windowMs,maxKeys=4096,clock=Date.now}){
 if(!Number.isInteger(limit)||limit<1||!Number.isInteger(windowMs)||windowMs<1||!Number.isInteger(maxKeys)||maxKeys<1)throw Error('LIMIT_CONFIG');
 const entries=new Map();
 return key=>{
  const now=clock();let item=entries.get(key);
  if(item&&item.until<=now){entries.delete(key);item=null}
  if(!item){if(entries.size>=maxKeys){for(const [k,v] of entries)if(v.until<=now)entries.delete(k);if(entries.size>=maxKeys)return false}item={n:0,until:now+windowMs};entries.set(key,item)}
  if(item.n>=limit)return false;item.n++;return true;
 };
}
function headers(res){for(const [k,v] of Object.entries({'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'",'Permissions-Policy':'camera=(), microphone=(), geolocation=()'}))res.setHeader(k,v)}
function originAllowed(req,allowedOrigin){
 const origin=req.headers.origin,site=req.headers['sec-fetch-site'];
 if(site==='cross-site')return false;
 if(origin!==undefined&&origin!==allowedOrigin)return false;
 return true;
}
module.exports={limiter,headers,originAllowed};
