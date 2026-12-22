"""Sentinel 0.6: documento federal integral, incluindo promulgação de vetos."""
import hashlib,re,json
from html.parser import HTMLParser
from urllib.request import Request,urlopen
from urllib.parse import urlsplit
from probe import Reader,clean
URL="https://www2.camara.leg.br/legin/fed/lei/2023/lei-14751-12-dezembro-2023-795052-normaatualizada-pl.html"
HEAD=r"LEI\s+N[º°o.]?\s*14\.?751\s*,?\s*DE\s+12\s+DE\s+DEZEMBRO\s+DE\s+2023"
def normalize(raw):
    p=Reader();p.feed(raw);p.close()
    return "\n".join(clean(x) for x in "".join(p.out).splitlines() if clean(x))
def validate(text):
    plain=text.replace("[TACHADO]","").replace("[/TACHADO]","")
    flat=clean(plain)
    if len(text)<25000 or len(text.encode())>1900000 or "\ufffd" in text:raise ValueError("TAMANHO_OU_CODIFICACAO")
    if not re.search(HEAD,flat[:1600],re.I):raise ValueError("IDENTIDADE")
    articles={int(m.group(1)) for m in re.finditer(r"(?im)^[ \t]*Art\.\s*(\d{1,3})(?!\d)",plain)}
    if not set(range(1,45))<=articles:raise ValueError("ARTIGOS_AUSENTES "+str(sorted(set(range(1,45))-articles)))
    if not re.search(r"Brasília,\s*12 de dezembro de 2023",flat,re.I):raise ValueError("PUBLICACAO_ORIGINAL")
    if not re.search(r"publicado no DOU de 13/6/2024",flat,re.I) or len(re.findall(r"publicado no DOU de 13/6/2024",flat,re.I))<7:raise ValueError("PROMULGACAO")
    if "flavio josé roman" not in flat[-1000:].casefold():raise ValueError("FINAL")
    return 44
def fetch():
    req=Request(URL,headers={"User-Agent":"NexusSentinel/0.6 (read-only legal monitoring)","Accept":"text/html"})
    with urlopen(req,timeout=30) as r:
        u=urlsplit(r.geturl());target=urlsplit(URL)
        if u.scheme!="https" or u.hostname!=target.hostname or u.path.lower()!=target.path.lower():raise ValueError("REDIRECIONAMENTO")
        if r.status!=200 or r.headers.get_content_type()!="text/html":raise ValueError("RESPOSTA")
        raw=r.read(8000001)
        if len(raw)>8000000:raise ValueError("LIMITE")
        enc=r.headers.get_content_charset()
        if not enc:
            m=re.search(rb'charset\s*=\s*["\']?([a-zA-Z0-9_-]+)',raw[:16000],re.I)
            enc=m[1].decode("ascii") if m else "utf-8"
        if enc.lower() in ("iso-8859-1","latin1","latin-1"):enc="windows-1252"
        text=normalize(raw.decode(enc,errors="strict"));validate(text)
        return text,hashlib.sha256(raw).hexdigest()
def collect():
    a,_=fetch();b,h=fetch()
    if a!=b:raise ValueError("CAPTURAS_DIVERGENTES")
    return b,h
def tests():
    text="LEI Nº 14.751, DE 12 DE DEZEMBRO DE 2023\n"+"\n".join("Art. "+str(i)+"º "+("Exemplo sintético. "*50) for i in range(1,45))+"\nBrasília, 12 de dezembro de 2023\n"+("publicado no DOU de 13/6/2024\n"*8)+"Flavio José Roman"
    assert validate(text)==44
    assert normalize("<p>Texto <s>revogado</s></p><script>ruído</script>")=="Texto [TACHADO]revogado[/TACHADO]"
    for invalid in [text.replace("14.751","14.752"),text.replace("Art. 44º","Ausente"),text.replace("13/6/2024",""),text.replace("Flavio José Roman",""),text[:500],text+"\ufffd"]:
        try:validate(invalid)
        except ValueError:pass
        else:raise AssertionError("invalid accepted")
    print("FEDERAL_TESTS_PASS: 8/8",flush=True)
if __name__=="__main__":
    tests()
    try:
        text,h=collect()
        print("FEDERAL_PROBE "+json.dumps({"status":"VALIDATED","articles":44,"bytes":len(text.encode()),"raw_hash":h,"text_hash":hashlib.sha256(text.encode()).hexdigest()}),flush=True)
    except Exception as e:
        print("FEDERAL_PROBE_FAILURE "+type(e).__name__+":"+str(e),flush=True)
        raise
