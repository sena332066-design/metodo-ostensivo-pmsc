"""Browser regression with fake REST responses; no connection to production."""
import json, os, shutil, subprocess, tempfile, threading, re
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
chrome=next((shutil.which(x) for x in ['google-chrome','chromium','chromium-browser'] if shutil.which(x)),None)
if not chrome: raise SystemExit('Chromium indisponível')
with tempfile.TemporaryDirectory() as td:
 p=Path(td)
 for f in ['nexus.html','nexus.js','nexus.css','nexus-fx.css','nexus-fx.js','nexus-sentinel.css','base.js','mo-icon.svg']:
  shutil.copyfile(f,p/f)
 mock=r"""window.MO_CONFIG={url:'https://nxtest.supabase.co',publishableKey:'test'};
 localStorage.setItem('sb-nxtest-auth-token',JSON.stringify({access_token:'test'}));
 const mode=new URLSearchParams(location.search).get('mode');
 const pilot={cod:'LI-01',tipo:'principal',titulo:'Estatuto da Polícia Militar de Santa Catarina',assuntos:['#001','#060','#061','#062','#063','#064'],fonte_url:'https://leis.alesc.sc.gov.br/'};
 const cat=[pilot,...Array.from({length:8},(_,i)=>({cod:'LI-'+(i+2),tipo:'principal',titulo:'Norma de teste longa para conferir a quebra de linha',assuntos:[],fonte_url:'https://leis.alesc.sc.gov.br/'})),{cod:'LI-20',tipo:'ligada',titulo:'Relacionada',ligada_a:['LI-01']}];
 const success={chave:'c1',estado:'BASELINE',coletado_em:'2026-12-22T02:15:59Z',fonte:'https://leis.alesc.sc.gov.br/',hash_atual:'a'.repeat(64)};
 window.fetch=async(u,o)=>{const p=u.searchParams,table=u.pathname.split('/').pop();let rows=[];
 if(mode==='error'&&table==='nexus_alertas')return {ok:false,status:503};
 if(table==='nexus_normas')rows=cat;
 if(table==='nexus_versoes')rows=[{hash:success.hash_atual}];
 if(table==='nexus_consultas')rows=[success];
 if(table==='nexus_alertas'&&mode==='alert')rows=[{cod:'LI-01',criado_em:success.coletado_em,diferencas:{artigos:[{artigo:'35',ids:['#064'],antes:'<script>não executar</script>',depois:'Texto '.repeat(100)}]}}];
 return {ok:true,headers:{get:()=> '0-0/'+rows.length},json:async()=>rows}};
 """
 (p/'config.js').write_text(mock)
 page=(p/'nexus.html').read_text()
 extra=r"""<script>
 addEventListener('load',()=>setTimeout(()=>{
  const q=new URLSearchParams(location.search),mode=q.get('mode'),w=document.documentElement.clientWidth;
  const checks={width:innerWidth===Number(q.get('width')),overflow:document.documentElement.scrollWidth<=w+1,baseline:document.querySelector('#nxCovered').textContent===(mode==='error'?'—':'6/13'),examples:!document.body.textContent.includes('Restaurar exemplos'),refresh:!document.querySelector('#nxReset').disabled,panels:[...document.querySelectorAll('.nx-panel,.nx-hero,.nx-st')].every(e=>{let r=e.getBoundingClientRect();return r.left>=-1&&r.right<=w+1}),alerts:mode==='error'?document.querySelector('#nxList').textContent.includes('não aferido'):mode==='alert'?document.querySelector('#nxList').textContent.includes('#064'):document.querySelector('#nxList').textContent.includes('Nenhum alerta registrado')};
  if(mode==='alert'){const btn=document.querySelector('#nxList button');btn.click();checks.expand=btn.getAttribute('aria-expanded')==='true'&&document.querySelector('.nx-card.open')!==null;checks.safeText=document.querySelector('.nx-det').textContent.includes('<script>não executar</script>');}
  parent.document.getElementById('result').textContent=JSON.stringify(Object.assign(JSON.parse(parent.document.getElementById('result').textContent||'{}'),{[q.get('case')]:checks}));
 },250));
 </script>"""
 (p/'nexus.html').write_text(page.replace('</body>',extra+'</body>'))
 cases=[(360,'ok'),(390,'ok'),(768,'ok'),(1280,'ok'),(390,'alert'),(390,'error')]
 wrapper='<!doctype html><meta charset=utf-8><pre id="result">{}</pre><script>let results={};addEventListener("message",e=>{if(e.origin!==location.origin)return;results[e.data.case]=e.data.checks;document.querySelector("#result").textContent=JSON.stringify(results)})</script>'
 for i,(w,m) in enumerate(cases):wrapper+=f'<iframe style="width:{w}px;height:900px;border:0" src="nexus.html?width={w}&mode={m}&case={i}"></iframe>'
 (p/'index.html').write_text(wrapper)
 class Quiet(SimpleHTTPRequestHandler):
  def log_message(self,*args):pass
 srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=td))
 threading.Thread(target=srv.serve_forever,daemon=True).start()
 try:
  proc=subprocess.run([chrome,'--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--disable-extensions','--virtual-time-budget=12000','--dump-dom',f'http://127.0.0.1:{srv.server_port}/'],capture_output=True,text=True,timeout=45)
  if proc.returncode: raise SystemExit(proc.stderr[-2000:])
  from html import unescape
  m=re.search(r'<pre id="result">(.*?)</pre>',proc.stdout,re.S)
  if not m:raise AssertionError('sem relatório do navegador')
  if not m.group(1).strip(): raise AssertionError('Relatório vazio: '+proc.stdout[-2500:]+' STDERR '+proc.stderr[-1500:])
  results=json.loads(unescape(m.group(1)))
  assert len(results)==len(cases),results
  failures=[(k,v) for k,cs in results.items() for v,ok in cs.items() if not ok]
  print('BROWSER_REPORT '+json.dumps(results,ensure_ascii=False))
  assert not failures,failures
  print('PASS_BROWSER: '+str(sum(len(x) for x in results.values()))+' checks / '+str(len(cases))+' scenarios')
 finally:srv.shutdown()
