"""R82 expansion: read-only qualification, no DB/network writes, no credentials."""
import json,re,hashlib,subprocess,tempfile,sys,os
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import Request,build_opener,HTTPRedirectHandler
from urllib.parse import urlsplit
from concurrent.futures import ThreadPoolExecutor
ROOT=Path(__file__).parent
SPECS=json.loads((ROOT/'expansion-sources.json').read_text())
HOSTS={urlsplit(s['url']).hostname for s in SPECS}
def canon(o):return json.dumps(o,ensure_ascii=False,sort_keys=True,separators=(',',':'))
def digest(o):return hashlib.sha256(canon(o).encode()).hexdigest()
def norm(s):return re.sub(r'\s+',' ',s).strip()
def safe(u):
 p=urlsplit(u)
 if p.scheme!='https' or p.hostname not in HOSTS or p.username or p.password or p.port not in (None,443):raise ValueError('URL')
 return p
class Redirect(HTTPRedirectHandler):
 def redirect_request(self,req,fp,code,msg,h,newurl):
  if safe(req.full_url).hostname!=safe(newurl).hostname:raise ValueError('HOST_REDIRECT')
  return super().redirect_request(req,fp,code,msg,h,newurl)
def fetch(s):
 safe(s['url'])
 with build_opener(Redirect()).open(Request(s['url'],headers={'User-Agent':'NexusR82/1.0 (public legal document qualification)','Accept':'text/html,application/pdf'}),timeout=22) as r:
  safe(r.geturl());raw=r.read(24000001)
  if r.status!=200 or not raw or len(raw)>24000000:raise ValueError('HTTP_OR_SIZE')
  return raw,r.headers.get_content_type(),r.headers.get_content_charset()
class HTML(HTMLParser):
 def __init__(self):
  super().__init__();self.rows=[];self.row=None;self.cell=None;self.text=[];self.skip=0
 def handle_starttag(self,t,a):
  if t in ('script','style','noscript'):self.skip+=1
  if self.skip:return
  if t=='tr':self.row=[]
  if t in ('td','th') and self.row is not None:self.cell=[]
  if t in ('p','div','br','h1','h2','h3','li','tr'):self.text.append('\n')
 def handle_endtag(self,t):
  if t in ('script','style','noscript') and self.skip:self.skip-=1
  if self.skip:return
  if t in ('td','th') and self.cell is not None and self.row is not None:self.row.append(norm(' '.join(self.cell)));self.cell=None
  if t=='tr' and self.row is not None:self.rows.append(self.row);self.row=None
  if t in ('p','div','h1','h2','h3','li','tr'):self.text.append('\n')
 def handle_data(self,d):
  if self.skip:return
  self.text.append(d)
  if self.cell is not None:self.cell.append(d)
def html(raw,enc):
 p=HTML()
 try:t=raw.decode(enc or 'utf-8-sig',errors='strict')
 except UnicodeError:t=raw.decode('windows-1252',errors='strict')
 p.feed(t);p.close()
 return p
def pdf(raw):
 if not raw.startswith(b'%PDF-') or b'%%EOF' not in raw[-4096:]:raise ValueError('PDF')
 with tempfile.TemporaryDirectory() as d:
  f=Path(d)/'doc.pdf';f.write_bytes(raw)
  p=subprocess.run(['pdftotext','-layout',str(f),'-'],capture_output=True,timeout=30,check=True)
  t=p.stdout.decode('utf-8',errors='strict')
 if len(t)<4000:raise ValueError('NO_TEXT')
 return t
def articles(t,kind):
 if kind=='cnmp':
  if not re.search(r'RESOLUÇÃO\s+N[º°o.]?\s*279,\s*DE\s*12\s+DE\s+DEZEMBRO\s+DE\s+2023',t[:4000],re.I) or 'controle externo da atividade policial' not in norm(t[:4000]).lower():raise ValueError('IDENTITY_CNMP')
  # remove recurrent PDF page headings/footers only
  t=re.sub(r'(?im)^\s*CONSELHO NACIONAL DO MINISTÉRIO PÚBLICO\s*$','',t)
  t=re.sub(r'(?im)^\s*RESOLUÇÃO Nº 279, DE 12 DE DEZEMBRO DE 2023\s*(?:\d+/15)?\s*$','',t)
  t=re.sub(r'(?m)^\s*\d+/15\s*$','',t)
  required=set(range(1,19))
 else:
  if not re.search(r'RESOLUÇÃO\s+CONTRAN\s+N[º°o.]?\s*918,\s*DE\s*28\s+DE\s+MARÇO\s+DE\s+2022',t[:4000],re.I):raise ValueError('IDENTITY_918')
  required=set(range(1,41))
 matches=list(re.finditer(r'(?im)^\s*Art\.\s*(\d{1,3})(?:\s*[-–]\s*([A-Z]))?(?=[º°. \t])',t))
 keys=[m[1]+('-'+m[2].upper() if m[2] else '') for m in matches]
 if not required.issubset({int(m[1]) for m in matches}) or len(keys)!=len(set(keys)):raise ValueError('ARTICLE_SEQUENCE')
 if kind=='cnmp' and set(keys)!=set(map(str,range(1,19))):raise ValueError('CNMP_ARTICLES')
 rows={}
 for i,m in enumerate(matches):
  value=norm(t[m.start():matches[i+1].start() if i+1<len(matches) else len(t)])
  if len(value)<25:raise ValueError('SHORT_ARTICLE')
  rows['ART:'+keys[i]]={'text':value}
 if kind=='cnmp' and ('180' not in rows['ART:18']['text'] or 'revogadas' not in rows['ART:17']['text'].lower()):raise ValueError('CNMP_TAIL')
 if kind=='contran918' and set(keys)!=set(map(str,range(1,41))):raise ValueError('TRUNCATED_918')
 return rows
def contran(p):
 rows={}
 for r in p.rows:
  if len(r)<4:continue
  number=re.match(r'^(\d{1,4})(?:\s|$)',r[0])
  if not number or re.search(r'compilad[ao]',r[0],re.I):continue
  if not re.fullmatch(r'\d{2}[./]\d{2}[./]\d{2,4}',r[1]):continue
  if not re.fullmatch(r'\d{2}[./]\d{2}[./]\d{2,4}',r[2]):continue
  if len(r[3])<20:raise ValueError('SHORT_EMENTA')
  k='RES:'+number[1]
  v={'date':r[1],'publication':r[2],'ementa':r[3],'notes':r[4:]}
  if k in rows and rows[k]!=v:raise ValueError('CONFLICTING_RESOLUTION')
  rows[k]=v
 if len(rows)<80 or not {'RES:918','RES:991','RES:1024'}.issubset(rows):
  print('INDEX_DIAGNOSTIC '+canon({'rows':len(p.rows),'accepted':len(rows),'sample':[r[:3] for r in p.rows if r and re.search(r'\b(?:1024|991|918)\b',r[0])][:12]}),flush=True)
  raise ValueError('INDEX_TRUNCATED')
 return rows
def stf_archive(t):
 # The appendix contains a contiguous list of the 56 enunciados, not the precedents.
 starts=list(re.finditer(r'(?im)^\s*Enunciados das Súmulas Vinculantes\s*$',t))
 if not starts:raise ValueError('APPENDIX')
 tail=t[starts[-1].end():]
 ms=list(re.finditer(r'(?im)^\s*Súmula Vinculante\s+(\d{1,2})\s*$',tail))
 if [int(m[1]) for m in ms]!=list(range(1,57)):raise ValueError('STF_ARCHIVE_SEQUENCE')
 rows={}
 for i,m in enumerate(ms):
  v=norm(re.sub(r'(?m)^\s*\d{3}\s*$','',tail[m.end():ms[i+1].start() if i+1<len(ms) else len(tail)]))
  if len(v)<25 or len(v)>3500:raise ValueError('STF_ARCHIVE_TEXT')
  rows['SV:'+m[1]]={'text':v,'status':'EDICAO_HISTORICA_2017'}
 return rows
def stf_live(p):
 t=''.join(p.text)
 # Reject navigation-only or commentary pages. Current list needs an independent verified latest number.
 if 'Aplicação das Súmulas no STF' not in t:raise ValueError('IDENTITY_STF')
 raise ValueError('CURRENT_STF_EXTRACTION_NOT_HOMOLOGATED')
def capture(s):
 raw,mime,enc=fetch(s);k=s['kind']
 if k in ('cnmp','contran918','stf_archive'):
  if mime!='application/pdf':raise ValueError('MIME_PDF')
  t=pdf(raw);return articles(t,k) if k!='stf_archive' else stf_archive(t)
 if mime!='text/html':raise ValueError('MIME_HTML')
 p=html(raw,enc)
 if re.search('access denied|request rejected|captcha|just a moment',''.join(p.text)[:1000],re.I):raise ValueError('BLOCKED')
 if k=='contran918_dou':
  t=''.join(p.text)
  start=re.search(r'RESOLUÇÃO\s+CONTRAN\s+N[º°o.]?\s*918,\s*DE\s*28\s+DE\s+MARÇO\s+DE\s+2022',t,re.I)
  if not start:raise ValueError('IDENTITY_918')
  t=t[start.start():]
  end=re.search(r'(?im)^\s*MARCELO SAMPAIO CUNHA FILHO\s*$',t)
  if not end:raise ValueError('SIGNATURE_918')
  return articles(t[:end.start()],'contran918')
 return contran(p) if k=='contran' else stf_live(p)
def impact(code,key):
 # Only explicit curricular candidates; no lexical guesses, no conclusion of legal effect.
 if code=='R82-CNMP-279' and key.startswith('ART:'):return ['#147']
 if code=='R82-CONTRAN-918' and key.startswith('ART:'):
  return ['#033','#109'] if key=='ART:3' else ['#033']
 if code=='R82-CONTRAN-INDICE':
  return {'RES:918':['#033','#109'],'RES:991':['#033','#109']}.get(key,[])
 # Archive never activates a current legal alert.
 return []
def qualify(s):
 try:
  a,b=capture(s),capture(s)
  if a!=b:raise ValueError('DIVERGENT_CAPTURE')
  if len(a)!=len(set(a)):raise ValueError('DUPLICATE_KEY')
  records=[{'key':k,'fingerprint':digest(v),'ids':impact(s['code'],k)} for k,v in sorted(a.items())]
  snap={'source':s['code'],'hash':digest(a),'records':a,'scope':s['scope']}
  d=Path(os.environ['RUNNER_TEMP'])/'r82-expansion';d.mkdir(exist_ok=True)
  (d/(s['code']+'.json')).write_text(canon(snap),encoding='utf8')
  return {'code':s['code'],'state':'QUALIFIED_HISTORICAL' if s['kind']=='stf_archive' else 'QUALIFIED_CONTENT_CANDIDATE','count':len(a),'hash':snap['hash'],'mapped':sum(bool(x['ids']) for x in records),'ids':sorted({i for x in records for i in x['ids']}),'metadata':records}
 except Exception as e:return {'code':s['code'],'state':'PENDING','error':type(e).__name__+':'+str(e)[:160]}
def tests():
 fixture=''.join('<tr><td>'+str(i)+'</td><td>01.01.26</td><td>02.01.26</td><td>Exemplo exclusivamente técnico sem efeito normativo.</td><td>nota</td></tr>' for i in range(918,1025))
 p=html(('<table>'+fixture+'</table>').encode(),'utf-8')
 assert len(contran(p))==107
 for bad in (fixture[:100],fixture+fixture.replace('nota','divergente')):
  try:contran(html(('<table>'+bad+'</table>').encode(),'utf-8'))
  except ValueError:pass
  else:raise AssertionError('bad index')
 assert impact('R82-CNMP-279','ART:11')==['#147']
 assert impact('R82-CONTRAN-918','ART:3')==['#033','#109']
 assert impact('R82-CONTRAN-INDICE','RES:1024')==[]
 assert impact('R82-STF-SV-2017','SV:11')==[]
 assert digest({'a':1,'b':2})==digest({'b':2,'a':1})
 assert digest({'a':1})!=digest({'a':2})
 for u in ('http://www.cnmp.mp.br/','https://example.invalid/','https://x@www.cnmp.mp.br/'):
  try:safe(u)
  except ValueError:pass
  else:raise AssertionError('bad url')
 print('R82_EXPANSION_CONTRACT_PASS 12',flush=True)
if __name__=='__main__':
 tests()
 if sys.argv[1:]==['--test']:sys.exit(0)
 if sys.argv[1:]!=['--qualify']:raise SystemExit('explicit mode')
 with ThreadPoolExecutor(max_workers=3) as pool:results=list(pool.map(qualify,SPECS))
 d=Path(os.environ['RUNNER_TEMP'])/'r82-expansion';d.mkdir(exist_ok=True)
 (d/'report.json').write_text(canon(results),encoding='utf8')
 for a in results:print('R82_EXPANSION_RESULT '+canon({k:v for k,v in a.items() if k!='metadata'}),flush=True)
,t)
  if not end:raise ValueError('SIGNATURE_918')
  return articles(t[:end.start()],'contran918')
 return contran(p) if k=='contran' else stf_live(p)
def impact(code,key):
 # Only explicit curricular candidates; no lexical guesses, no conclusion of legal effect.
 if code=='R82-CNMP-279' and key.startswith('ART:'):return ['#147']
 if code=='R82-CONTRAN-918' and key.startswith('ART:'):
  return ['#033','#109'] if key=='ART:3' else ['#033']
 if code=='R82-CONTRAN-INDICE':
  return {'RES:918':['#033','#109'],'RES:991':['#033','#109']}.get(key,[])
 # Archive never activates a current legal alert.
 return []
def qualify(s):
 try:
  a,b=capture(s),capture(s)
  if a!=b:raise ValueError('DIVERGENT_CAPTURE')
  if len(a)!=len(set(a)):raise ValueError('DUPLICATE_KEY')
  records=[{'key':k,'fingerprint':digest(v),'ids':impact(s['code'],k)} for k,v in sorted(a.items())]
  snap={'source':s['code'],'hash':digest(a),'records':a,'scope':s['scope']}
  d=Path(os.environ['RUNNER_TEMP'])/'r82-expansion';d.mkdir(exist_ok=True)
  (d/(s['code']+'.json')).write_text(canon(snap),encoding='utf8')
  return {'code':s['code'],'state':'QUALIFIED_HISTORICAL' if s['kind']=='stf_archive' else 'QUALIFIED_CONTENT_CANDIDATE','count':len(a),'hash':snap['hash'],'mapped':sum(bool(x['ids']) for x in records),'ids':sorted({i for x in records for i in x['ids']}),'metadata':records}
 except Exception as e:return {'code':s['code'],'state':'PENDING','error':type(e).__name__+':'+str(e)[:160]}
def tests():
 fixture=''.join('<tr><td>'+str(i)+'</td><td>01.01.26</td><td>02.01.26</td><td>Exemplo exclusivamente técnico sem efeito normativo.</td><td>nota</td></tr>' for i in range(918,1025))
 p=html(('<table>'+fixture+'</table>').encode(),'utf-8')
 assert len(contran(p))==107
 for bad in (fixture[:100],fixture+fixture.replace('nota','divergente')):
  try:contran(html(('<table>'+bad+'</table>').encode(),'utf-8'))
  except ValueError:pass
  else:raise AssertionError('bad index')
 assert impact('R82-CNMP-279','ART:11')==['#147']
 assert impact('R82-CONTRAN-918','ART:3')==['#033','#109']
 assert impact('R82-CONTRAN-INDICE','RES:1024')==[]
 assert impact('R82-STF-SV-2017','SV:11')==[]
 assert digest({'a':1,'b':2})==digest({'b':2,'a':1})
 assert digest({'a':1})!=digest({'a':2})
 for u in ('http://www.cnmp.mp.br/','https://example.invalid/','https://x@www.cnmp.mp.br/'):
  try:safe(u)
  except ValueError:pass
  else:raise AssertionError('bad url')
 print('R82_EXPANSION_CONTRACT_PASS 12',flush=True)
if __name__=='__main__':
 tests()
 if sys.argv[1:]==['--test']:sys.exit(0)
 if sys.argv[1:]!=['--qualify']:raise SystemExit('explicit mode')
 with ThreadPoolExecutor(max_workers=3) as pool:results=list(pool.map(qualify,SPECS))
 d=Path(os.environ['RUNNER_TEMP'])/'r82-expansion';d.mkdir(exist_ok=True)
 (d/'report.json').write_text(canon(results),encoding='utf8')
 for a in results:print('R82_EXPANSION_RESULT '+canon({k:v for k,v in a.items() if k!='metadata'}),flush=True)
