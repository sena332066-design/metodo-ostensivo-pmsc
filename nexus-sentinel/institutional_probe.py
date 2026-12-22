"""Diagnóstico de expansão: leitura oficial, sem gravações ou alertas."""
import re,json,hashlib,time
from urllib.request import Request,urlopen
from urllib.parse import urlsplit
from probe import Reader, clean, ARTICLE
TARGETS=[("LI-04","21345",r"LEI\s+COMPLEMENTAR\s+N[º°o.]?\s*587\b"),("LI-05","21457",r"LEI\s+COMPLEMENTAR\s+N[º°o.]?\s*801\b"),("LI-06","20899",r"LEI\s+COMPLEMENTAR\s+N[º°o.]?\s*765\b"),("LI-07","52563",r"DECRETO\s+N[º°o.]?\s*1\.?601\b"),("LI-08","6383",r"LEI\s+N[º°o.]?\s*5\.?209\b"),("LI-09","7420",r"LEI\s+N[º°o.]?\s*6\.?217\b"),("LI-13","21318",r"LEI\s+N[º°o.]?\s*18\.?321\b"),("LI-14","45621",r"DECRETO\s+N[º°o.]?\s*1\.?479\b")]
def fetch(path):
    url="https://leis.alesc.sc.gov.br/ato-normativo/"+path
    with urlopen(Request(url,headers={"User-Agent":"NexusSentinel/0.5 (legal source validation)","Accept":"text/html"}),timeout=15) as r:
        u=urlsplit(r.geturl())
        if u.scheme!="https" or u.hostname!="leis.alesc.sc.gov.br" or u.path.rstrip("/")!="/ato-normativo/"+path:raise ValueError("redirect")
        if r.status!=200 or r.headers.get_content_type()!="text/html":raise ValueError("response")
        raw=r.read(8000001)
        if len(raw)>8000000:raise ValueError("size")
        parser=Reader();parser.feed(raw.decode(r.headers.get_content_charset() or "utf-8",errors="strict"));parser.close()
        txt="\n".join(clean(x) for x in "".join(parser.out).splitlines() if clean(x))
        return txt,hashlib.sha256(raw).hexdigest()
def check(cod,path,identity):
    suffix="/compilado" if cod=="LI-07" else "/documento"
    text,h=fetch(path+suffix)
    head=text.splitlines()[:8]
    if not re.search(identity,head[0].replace("[TACHADO]","").replace("[/TACHADO]",""),re.I):raise ValueError("identity: "+repr(head[0])[:160])
    if cod=="LI-07" and not re.search("Versão compilada",text[:1200],re.I):raise ValueError("version")
    a=list(ARTICLE.finditer(text))
    if not a:raise ValueError("no_articles")
    other,h2=fetch(path+suffix)
    if other!=text:raise ValueError("unstable")
    print("SOURCE_RESULT "+json.dumps({"cod":cod,"path":path,"status":"CAPTURED","heading":head[0],"articles":len(a),"first":a[0][1],"last":a[-1][1],"keys":[m[1] for m in a],"head":head[:2],"text_bytes":len(text.encode()),"normalized_sha256":hashlib.sha256(text.encode()).hexdigest(),"raw_sha256":h,"tail":text.splitlines()[-3:]},ensure_ascii=False),flush=True)
def main():
    for cod,path,identity in TARGETS:
        try:check(cod,path,identity)
        except Exception as e:
            print("SOURCE_RESULT "+json.dumps({"cod":cod,"path":path,"status":"NOT_VALIDATED","reason":type(e).__name__+":"+str(e)[:180]},ensure_ascii=False),flush=True)
        time.sleep(1)
if __name__=="__main__":main()
