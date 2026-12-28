"""Nexus Sentinel: prova de conceito somente leitura. Sem Supabase ou alertas reais."""
import hashlib, json, re, sys, unicodedata
from datetime import datetime, timezone
from html.parser import HTMLParser
from transport import bounded_fetch, classify
from urllib.request import Request, urlopen
from urllib.parse import urlsplit

URL = "https://leis.alesc.sc.gov.br/ato-normativo/7421/compilado"
RANGES = [(1,32,"#001"),(33,60,"#064"),(61,73,"#063"),(74,107,"#062"),(108,134,"#061"),(140,164,"#060")]
BLOCK = set("p div h1 h2 h3 h4 h5 h6 br li tr table section article".split())
IGNORE = {"head","script","style","nav","footer","noscript"}
STRIKE = {"s","strike","del"}
ARTICLE = re.compile(r"(?im)^Art\.\s*(\d{1,3}(?:\s*[-–]\s*[A-Z])?)\s*[º°.]?\s*")
class Reader(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out=[]; self.skip=[]; self.strike=[]
    def handle_starttag(self, tag, attrs):
        if tag in IGNORE: self.skip.append(tag)
        if self.skip: return
        if tag in BLOCK: self.out.append("\n")
        if tag in ("td","th"): self.out.append(" | ")
        if tag in STRIKE: self.out.append("[TACHADO]"); self.strike.append(tag)
    def handle_endtag(self, tag):
        if self.skip:
            if tag==self.skip[-1]: self.skip.pop()
            return
        if tag in STRIKE and self.strike and tag==self.strike[-1]:
            self.strike.pop(); self.out.append("[/TACHADO]")
        if tag in BLOCK: self.out.append("\n")
    def handle_data(self, data):
        if not self.skip: self.out.append(data)
def digest(v):
    return hashlib.sha256(v.encode("utf-8")).hexdigest()
def clean(s):
    return re.sub(r"\s+"," ",unicodedata.normalize("NFC",s)).strip()
def parse(raw):
    p=Reader(); p.feed(raw); p.close()
    text="\n".join(clean(line) for line in "".join(p.out).splitlines() if clean(line))
    if not re.search(r"LEI\s+N[º°o.]?\s*6[.]218",text,re.I) or not re.search("Versão Compilada",text,re.I):
        raise ValueError("Identidade ou versão compilada não confirmada")
    matches=list(ARTICLE.finditer(text))
    if not matches: raise ValueError("Sem artigos reconhecidos")
    annex=re.search(r"(?im)^ANEXO\s+I\s*$",text)
    annex2=re.search(r"(?im)^ANEXO\s+II\s*$",text)
    if not annex or not annex2 or annex2.start()<=annex.start(): raise ValueError("Anexos incompletos")
    keys=[]; records={}
    for i,m in enumerate(matches):
        if m.start()>=annex.start(): break
        k=re.sub(r"\s+","",m[1].replace("–","-"))
        if k in records: raise ValueError("Artigo repetido: "+k)
        end=min(matches[i+1].start() if i+1<len(matches) else len(text),annex.start())
        value=clean(text[m.start():end])
        if not clean(text[m.end():end]): raise ValueError("Artigo sem conteúdo: "+k)
        keys.append(k); records[k]=value
    expected=set(map(str,range(1,165)))
    missing=expected-set(keys)
    if missing: raise ValueError("Artigos-base ausentes: "+",".join(sorted(missing,key=int)))
    if any(not 1<=int(k.split("-")[0])<=164 for k in keys): raise ValueError("Artigo fora da faixa esperada")
    if [int(k.split("-")[0]) for k in keys]!=sorted(int(k.split("-")[0]) for k in keys): raise ValueError("Sequência irregular")
    return {"metadata":clean(text[:matches[0].start()]),"articles":records,"annexes":clean(text[annex.start():])}
def ids(k):
    n=int(k.split("-")[0])
    return [id for a,b,id in RANGES if a<=n<=b]
def snapshot(doc):
    return digest(json.dumps(doc,ensure_ascii=False,sort_keys=True,separators=(",",":")))
def compare(old,new):
    result=[]
    for key in sorted(set(old["articles"])|set(new["articles"]),key=lambda k:(int(k.split("-")[0]),k)):
        a,b=old["articles"].get(key),new["articles"].get(key)
        if a!=b:
            result.append({"article":key,"ids":ids(key),"review_scope":"ID" if ids(key) else "SEM_ID_DIRETO","type":"added" if a is None else "removed" if b is None else "changed","old_hash":digest(a) if a else None,"new_hash":digest(b) if b else None})
    return {"status":"SEM_ALTERACAO" if snapshot(old)==snapshot(new) else "POSSIVEL_ALTERACAO","articles":result,"metadata_changed":old["metadata"]!=new["metadata"],"annexes_changed":old["annexes"]!=new["annexes"]}
@bounded_fetch
def fetch():
    req=Request(URL,headers={"User-Agent":"NexusSentinel/0.1 (read-only legal monitoring pilot)","Accept":"text/html"})
    with urlopen(req,timeout=30) as r:
        u=urlsplit(r.geturl())
        if u.scheme!="https" or u.hostname!="leis.alesc.sc.gov.br" or u.path.rstrip("/")!="/ato-normativo/7421/compilado": raise ValueError("Redirecionamento inesperado")
        if r.status!=200 or r.headers.get_content_type()!="text/html": raise ValueError("Resposta inesperada")
        raw=r.read(8_000_001)
        if len(raw)>8_000_000: raise ValueError("Documento acima do limite")
        return raw.decode(r.headers.get_content_charset() or "utf-8",errors="strict"),hashlib.sha256(raw).hexdigest()
def fixture(change="", omit=0, annex=True):
    return "<html><head><title>Teste sintético</title></head><body><h1>LEI Nº 6.218</h1><p>Versão Compilada</p>"+ "".join("<p>Art. "+str(i)+". Texto fictício "+(change if i==35 else "estável")+"</p>" for i in range(1,165) if i!=omit)+("<h2>ANEXO I</h2><p>Quadro fictício</p><h2>ANEXO II</h2><p>Quadro fictício</p>" if annex else "")+"</body></html>"
def tests():
    a=parse(fixture("original")); b=parse(fixture("mudança"))
    checks=[]
    def check(name,value):
        if not value: raise AssertionError(name)
        checks.append(name)
    check("identical",compare(a,a)["status"]=="SEM_ALTERACAO")
    check("normalized_whitespace",snapshot(a)==snapshot(parse(fixture("original").replace("Texto fictício","Texto   fictício"))))
    c=compare(a,b)
    check("art35_change",c["articles"][0]["article"]=="35" and len(c["articles"])==1)
    check("id064",c["articles"][0]["ids"]==["#064"])
    check("unmapped_135",ids("135")==[])
    check("suffix",ids("35-A")==["#064"])
    check("range_boundaries",all(ids(str(i))==[id] for x,y,id in RANGES for i in [x,y]))
    check("revocation_preserved",snapshot(parse(fixture("revogado")))!=snapshot(a))
    check("strike_preserved",snapshot(parse(fixture("<s>original</s>")))!=snapshot(a))
    check("metadata_change",compare(a,parse(fixture("original").replace("Versão Compilada","Versão Compilada - ato novo")))["metadata_changed"])
    check("annex_change",compare(a,parse(fixture("original").replace("Quadro fictício","Quadro alterado")))["annexes_changed"])
    check("script_ignored",snapshot(a)==snapshot(parse(fixture("original").replace("</body>","<script>Ruído</script></body>"))))
    for name,html in [("missing_article",fixture("original",omit=35)),("missing_annex",fixture("original",annex=False)),("wrong_law",fixture().replace("6.218","9.999")),("duplicate",fixture().replace("Art. 36.","Art. 35.")),("invalid_html","<html>Erro 503</html>")]:
        try: parse(html)
        except ValueError: checks.append(name)
        else: raise AssertionError(name)
    print(json.dumps({"synthetic_tests_passed":len(checks),"checks":checks},ensure_ascii=False))
if __name__=="__main__":
    tests()
    if "--live" in sys.argv:
        try:
            raw,h=fetch(); a=parse(raw)
            raw2,h2=fetch(); b=parse(raw2)
            print(json.dumps({"mode":"LIVE_READ_ONLY","source":URL,"checked_at":datetime.now(timezone.utc).isoformat(),"raw_sha256":h,"second_raw_sha256":h2,"normalized_sha256":snapshot(a),"articles":len(a["articles"]),"comparison":compare(a,b),"notice":"Sem baseline persistida. Nenhum alerta real ou registro Supabase."},ensure_ascii=False))
        except Exception as e:
            print(json.dumps({"status":"FALHA_COLETA_OU_VALIDACAO","error":str(e),"source":URL},ensure_ascii=False)); sys.exit(2)
