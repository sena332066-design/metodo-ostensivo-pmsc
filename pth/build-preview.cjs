'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=path.join(root,'mo-preview');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const write=(p,s)=>fs.writeFileSync(path.join(out,p),s);
const allowed=new Set(['mo-svo.css','mo-svo-performance.css','mo-smo.css','mo-smo.js','style.css','ostensivas.css','ostensivas-game.css','mo-azul-v16.css','mo-ostensivas-holo.css','mo-transicao.css','oq-fx.css','suave-fx.css','oq-fx2.css','sem-cantos.css','cores-acabamento.css','mo-identidade.css','mo-r50-visual.css','mo-estudo-visual.css','mo-mic.css','mo-tac.css','oq-feedback.css','mo-fold.css','mo-cognitive-flow.css','base.js','gm-escala.js','mo-mic.js','mo-nc-core.js','mo-nc-catalog.js','mo-tac.js','ostensivas.js','ostensivas-preselect.js','ostensivas-back.js','ostensivas-leitura.js','ostensivas-grafico.js','ostensivas-game.js','mo-transicao.js','mo-fold.js']);
let html=read('ostensivas.html');
html=html.replace(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/[^"]+"><\/script>\s*<script src="config\.js"><\/script>/,'<script src="lab-mock.js"></script>');
assert.ok(html.includes('src="lab-mock.js"'));
html=html.replace(/<link\b[^>]*\brel="(?:manifest|apple-touch-icon|icon)"[^>]*>/g,'');
const csp="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; worker-src 'none'; frame-src 'none'";
const meta='<meta http-equiv="Content-Security-Policy" content="'+csp+'">';
html=html.replace('<head>','<head>'+meta).replace('</head>','<link rel="stylesheet" href="lab.css"></head>').replace('<body class="holo-preview">','<body class="holo-preview"><div class="lab-banner"><b>LABORATÓRIO MO · DADOS FICTÍCIOS</b><span>Nenhum lançamento real. Homologação patrimonial bloqueada.</span><a href="index.html">Trocar cenário</a></div>');
assert.ok(!html.includes('config.js')&&!html.includes('cdn.jsdelivr.net'));
const refs=[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>m[1].split('?')[0]).filter(p=>!['index.html','lab.css','lab-mock.js'].includes(p));
assert.ok(refs.every(p=>allowed.has(p)),'Dependência não autorizada');
fs.mkdirSync(out,{recursive:true});
assert.equal(fs.readdirSync(out).length,0,'Diretório de saída deve estar vazio');
for(const p of new Set(refs)){
 let s=read(p);
 if(p==='mo-nc-catalog.js')s='window.MO_NC_CATALOG={};';
 if(p==='mo-tac.js'){const a=s.indexOf('const bank='),b=s.indexOf(';\nconst bySource',a);assert.ok(a>=0&&b>a);s=s.slice(0,a)+'const bank=[]'+s.slice(b);}
 write(p,s);
}
const css=read('pth/lab.css');write('lab.css',css);write('lab-mock.js',read('pth/lab-mock.js'));write('ostensivas.html',html);
write('index.html','<!doctype html><html lang="pt-BR"><head>'+meta+'<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MO · Laboratório</title><link rel="stylesheet" href="lab.css"></head><body><main class="lab-home"><p class="lab-kicker">MÉTODO OSTENSIVO / PTH</p><h1>Laboratório de homologação</h1><p>Interface real de questões, com dados fictícios e armazenamento local separado. Nenhuma conexão com o Supabase. Escolha o cenário a testar.</p><a class="lab-tile" href="ostensivas.html?mode=normal"><b>Questões regulares</b><span>Marcação, eliminação, correção e contra-ataque.</span></a><a class="lab-tile" href="ostensivas.html?mode=ref"><b>Banco Reforço</b><span>Fluxo obrigatório de reforço.</span></a><a class="lab-tile" href="ostensivas.html?mode=rec"><b>Banco Recuperação</b><span>Fila fictícia com 20 entradas.</span></a><p class="lab-note">TAC, retenção longitudinal, aulas e demais motores não incluídos nesta versão de laboratório. Não use os exemplos para estudar.</p></main></body></html>');
const files=fs.readdirSync(out);assert.ok(!files.includes('config.js'));assert.ok(!files.some(x=>/\.pdf$|\.sql$|\.env|\.zip$/.test(x)));console.log('LAB_BUILD_PASS '+files.length+' arquivos; CSP connect-src none; catálogo e TAC sem dados reais');
