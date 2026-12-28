'use strict';
// Diagnostico sem escrita no aplicativo. Relatorios em RUNNER_TEMP, sem trechos de codigo nos logs.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const root=process.cwd(),out=process.env.OCO_REPORT_DIR;
if(!out||path.resolve(out).startsWith(root+path.sep))throw Error('Relatorio precisa ficar fora da arvore do aplicativo');
fs.mkdirSync(out,{recursive:true});
const load=name=>require(path.join(process.env.OCO_TOOLS,'node_modules',name));
const tracked=cp.execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
const names=tracked.filter(x=>/^[^/]+\.(js|css|html)$/.test(x));
const js=names.filter(x=>x.endsWith('.js')),css=names.filter(x=>x.endsWith('.css')),html=names.filter(x=>x.endsWith('.html'));
const generated=new Set(['base.js','mo-nc-catalog.js','mo-tac.js']);
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const fingerprint=()=>crypto.createHash('sha256').update(JSON.stringify(names.map(p=>[p,crypto.createHash('sha256').update(read(p)).digest('hex')]))).digest('hex');
const before=fingerprint();
const summary={base:cp.execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),files:{js:js.length,css:css.length,html:html.length,generatedOrMixed:[...generated]},tools:{},scope:'arquivos raiz rastreados; bancos gerados/mistos separados no relatorio; nao inclui SQL/Python/TS nesta afericao'};
const save=(name,data)=>fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(data,null,2));
function counts(items){const o={};for(const k of items)o[k]=(o[k]||0)+1;return Object.fromEntries(Object.entries(o).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])))}
async function run(name,fn){try{summary.tools[name]={status:'OK',...await fn()}}catch(e){summary.tools[name]={status:'FALHA_FERRAMENTA',error:String(e?.message||e).slice(0,180)};process.exitCode=1}}
(async()=>{
 await run('inventario',async()=>{
  const refs=[],missing=[],links=new Set(),colors=[],important=[],byFile=[];
  for(const file of names){const s=read(file);byFile.push({file,bytes:Buffer.byteLength(s),lines:s.split(/\r?\n/).length});if(file.endsWith('.html')||file.endsWith('.css'))for(const m of s.matchAll(/(?:\b(?:src|href)\s*=\s*["']([^"']+)["']|@import\s+(?:url\(\s*)?["']([^"']+)["'])/gi)){let ref=m[1]||m[2];if(!/^[a-zA-Z0-9_.-]+\.(js|css|html|svg|webmanifest)(?:[?#].*)?$/.test(ref))continue;ref=ref.split(/[?#]/)[0];refs.push({file,ref});links.add(ref);if(!fs.existsSync(path.join(root,ref)))missing.push({file,ref})}
  if(file.endsWith('.css')){for(const m of s.matchAll(/#[0-9a-f]{3,8}\b/gi))if([4,5,7,9].includes(m[0].length))colors.push(m[0].toUpperCase());important.push({file,count:(s.match(/!important\b/g)||[]).length})}}
  const candidates=names.filter(p=>/\.(js|css)$/.test(p)&&!links.has(p));save('inventario',{byFile,refs,missing,candidates,colors:counts(colors),important});
  return {lines:byFile.reduce((n,x)=>n+x.lines,0),missingLiteralRefs:missing.length,unreferencedLiteralCandidates:candidates.length,hexColorTokens:new Set(colors).size,importantOccurrences:important.reduce((n,x)=>n+x.count,0)};
 });
 await run('eslint',async()=>{
  const {ESLint}=load('eslint');const e=new ESLint({cwd:root,overrideConfigFile:true,overrideConfig:[{files:['**/*.js'],languageOptions:{ecmaVersion:'latest',sourceType:'script'},rules:{'no-dupe-keys':'error','no-dupe-args':'error','no-unreachable':'error','no-constant-binary-expression':'error','no-unsafe-finally':'error','no-invalid-regexp':'error','no-sparse-arrays':'warn','no-unused-vars':['warn',{vars:'local',args:'none',caughtErrors:'none',ignoreRestSiblings:true}],'no-eval':'warn','no-implied-eval':'warn','no-new-func':'warn','no-restricted-syntax':['warn',{selector:"AssignmentExpression[left.type='MemberExpression'][left.property.name='innerHTML']",message:'Revisar origem e sanitizacao do HTML; nao e prova de vulnerabilidade.'}]}}]});
  const r=await e.lintFiles(js),rows=r.flatMap(x=>x.messages.map(m=>({file:path.relative(root,x.filePath),line:m.line,col:m.column,rule:m.ruleId||'parse',severity:m.severity,fatal:!!m.fatal})));save('eslint',rows);return {files:r.length,errors:rows.filter(x=>x.severity===2).length,warnings:rows.filter(x=>x.severity===1).length,fatal:rows.filter(x=>x.fatal).length,rules:counts(rows.map(x=>x.rule)),generatedOrMixed:rows.filter(x=>generated.has(x.file)).length};
 });
 await run('stylelint',async()=>{
  const s=load('stylelint');const r=await s.lint({cwd:root,files:css,config:{rules:{'block-no-empty':true,'color-no-invalid-hex':true,'declaration-block-no-duplicate-properties':[true,{ignore:['consecutive-duplicates-with-different-values']}],'no-duplicate-selectors':true,'no-invalid-double-slash-comments':true,'font-family-no-duplicate-names':true,'property-no-unknown':[true,{ignoreProperties:['composes']}]}}});
  const rows=r.results.flatMap(x=>x.warnings.map(m=>({file:path.relative(root,x.source),line:m.line,col:m.column,rule:m.rule,severity:m.severity})));save('stylelint',rows);return {files:r.results.length,findings:rows.length,rules:counts(rows.map(x=>x.rule))};
 });
 await run('prettier',async()=>{
  const p=load('prettier'),different=[],parseErrors=[];for(const file of names.filter(p=>!generated.has(p))){try{if(!await p.check(read(file),{filepath:file}))different.push(file)}catch{parseErrors.push(file)}}
  save('prettier',{different,parseErrors});return {files:names.length-names.filter(p=>generated.has(p)).length,formatCandidates:different.length,parseErrors:parseErrors.length,applied:0};
 });
 await run('jscpd',async()=>{
  // Scan an explicit copy of root JS/CSS, excluding mixed generated banks.
  const dir=path.join(out,'dup-input'),dest=path.join(out,'dup-report');fs.mkdirSync(dir,{recursive:true});fs.mkdirSync(dest,{recursive:true});
  for(const f of [...js,...css].filter(p=>!generated.has(p)))fs.copyFileSync(path.join(root,f),path.join(dir,f));
  const bin=path.join(process.env.OCO_TOOLS,'node_modules','.bin','jscpd');
  const r=cp.spawnSync(bin,[dir,'--format','javascript,css','--min-lines','5','--min-tokens','70','--reporters','json','--output',dest],{encoding:'utf8',timeout:90000,maxBuffer:4*1024*1024});
  if(r.error||r.status!==0)throw Error('jscpd nao concluiu: '+(r.error?.code||r.status));
  const data=JSON.parse(fs.readFileSync(path.join(dest,'jscpd-report.json'),'utf8'));if(!data.statistics?.total||!Array.isArray(data.duplicates))throw Error('Relatorio jscpd invalido');
  const t=data.statistics.total;const pairs=data.duplicates.map(x=>({first:path.basename(x.firstFile.name),second:path.basename(x.secondFile.name),firstLine:x.firstFile.start,secondLine:x.secondFile.start,lines:x.lines,tokens:x.tokens}));save('jscpd',{statistics:t,pairs});fs.rmSync(dir,{recursive:true,force:true});fs.rmSync(dest,{recursive:true,force:true});
  return {files:t.sources,clones:data.duplicates.length,duplicatedLines:t.duplicatedLines,percentage:t.percentage};
 });
 if(fingerprint()!==before)throw Error('Fonte alterada durante auditoria');
 summary.sourceUnchanged=true;save('summary',summary);console.log('OCO_STATIC_SUMMARY '+JSON.stringify(summary));
})().catch(e=>{console.error('OCO_FATAL',String(e.message).slice(0,180));process.exitCode=1});
