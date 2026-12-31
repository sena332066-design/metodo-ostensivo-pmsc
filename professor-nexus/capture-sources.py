#!/usr/bin/env python3
"""Single candidate evidence capture, not a normative monitor. Failure doesn't unblock live use."""
import json, urllib.request, hashlib, pathlib, subprocess, re
root=pathlib.Path('pn-source-evidence'); root.mkdir(exist_ok=True)
source=json.loads(pathlib.Path('professor-nexus/sources/pmsc-dec03.json').read_text())
out=[]
for item in source['inventory']:
 if item['kind'] not in ('official_consolidated','third_amendment'):continue
 name=item['kind']+'.pdf'; result={'kind':item['kind'],'url':item['url']}
 try:
  req=urllib.request.Request(item['url'],headers={'User-Agent':'MO-documentary-evidence/1.0'})
  with urllib.request.urlopen(req,timeout=12) as r:
   if not r.url.startswith('https://anexos-r2.selecao.net.br/'):raise ValueError('unexpected redirect')
   data=r.read(25000001)
  if not data.startswith(b'%PDF-') or len(data)>25000000:raise ValueError('invalid PDF')
  p=root/name;p.write_bytes(data)
  result.update(bytes=len(data),sha256=hashlib.sha256(data).hexdigest(),status='retrieved_not_signature_verified')
  try:
   text=subprocess.check_output(['pdftotext','-f','10' if item['kind']=='official_consolidated' else '1','-l','11' if item['kind']=='official_consolidated' else '1',str(p),'-'],text=True,timeout=15)
   text=re.sub(r'\s+',' ',text)
   if item['kind']=='official_consolidated':result['text_checks']=all(x in text for x in ['11.5','NPR','0,20','11.7'])
   else:result['text_checks']='13.4' in text and 'Aptidão' in text
  except Exception:result['text_checks']='not_available'
 except Exception as e:result.update(status='not_retrieved',reason=type(e).__name__)
 out.append(result)
(root/'manifest.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print('PN_SOURCE_ARCHIVE '+json.dumps(out,ensure_ascii=False))
