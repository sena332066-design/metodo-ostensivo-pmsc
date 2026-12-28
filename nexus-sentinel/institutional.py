"""Sentinel 0.5: leitura integral dos textos institucionais da ALESC.
Sem interpretação jurídica automática. Preserva texto, tabelas e marcas de tachado.
"""
import re, json, hashlib, time
from transport import bounded_fetch, classify
from urllib.request import Request, urlopen
from urllib.parse import urlsplit
from probe import Reader, clean, ARTICLE
# code: (source path, heading regexp, final numbered article, min chars, mandatory annexes, final marker)
SPECS={
 "LI-04":("21345/documento",r"LEI\s+COMPLEMENTAR\s+N[º°o.]?\s*587\b",22,10000,[],"Governador do Estado"),
 "LI-05":("21457/documento",r"LEI\s+COMPLEMENTAR\s+N[º°o.]?\s*801\b",52,20000,["ANEXO I","ANEXO II"],"4.572"),
 "LI-06":("20899/documento",r"LEI\s+COMPLEMENTAR\s+N[º°o.]?\s*765\b",16,8000,["ANEXO I","ANEXO II","ANEXO III","ANEXO IV"],"Assinatura do responsável pelo recebimento do Termo de Opção"),
 "LI-07":("52563/compilado",r"DECRETO\s+N[º°o.]?\s*1\.?601\b",176,100000,["ANEXO ÚNICO"],"1º de janeiro de 2022"),
 "LI-08":("6383/documento",r"LEI\s+N[º°o.]?\s*5\.?209\b",15,5000,[],"Governador do Estado"),
 "LI-09":("7420/documento",r"LEI\s+N[º°o.]?\s*6\.?217\b",62,20000,[],"Governador do Estado"),
 "LI-13":("21318/documento",r"LEI\s+N[º°o.]?\s*18\.?321\b",2,500,[],"Governador do Estado"),
 "LI-14":("45621/documento",r"DECRETO\s+N[º°o.]?\s*1\.?479\b",18,35000,["ANEXO I","ANEXO II","ANEXO III","ANEXO IV"],"Dimensão: elevado")
}
ROOT="https://leis.alesc.sc.gov.br/ato-normativo/"
def url(cod):return ROOT+SPECS[cod][0]
def strip_marks(s):return s.replace("[TACHADO]","").replace("[/TACHADO]","")
def normal(raw):
    p=Reader();p.feed(raw);p.close()
    return "\n".join(clean(x) for x in "".join(p.out).splitlines() if clean(x))
def validate(cod,text):
    path,identity,last,minimum,annexes,tail=SPECS[cod]
    plain=strip_marks(text)
    heading=clean("\n".join(plain.splitlines()[:4]))
    if not re.match(identity,heading,re.I):raise ValueError("IDENTIDADE: "+heading[:160])
    if len(text)<minimum or len(text.encode())>1900000:raise ValueError("TAMANHO")
    if cod=="LI-07" and "versão compilada" not in plain[:300].lower():raise ValueError("VERSAO")
    numbers={int(m[1].split("-")[0].split("–")[0].strip()) for m in ARTICLE.finditer(plain)}
    missing=set(range(1,last+1))-numbers
    if missing:raise ValueError("ARTIGOS_AUSENTES: "+",".join(map(str,sorted(missing))))
    for a in annexes:
        if not re.search(r"(?im)^"+r"\s+".join(re.escape(x) for x in a.split())+r"(?:\s|$)",plain):raise ValueError("ANEXO_AUSENTE: "+a)
    if clean(tail).casefold() not in clean(plain[-1500:]).casefold():raise ValueError("FINAL_AUSENTE")
    return len(numbers)
@bounded_fetch
def fetch(cod):
    path=SPECS[cod][0]
    req=Request(url(cod),headers={"User-Agent":"NexusSentinel/0.5 (read-only legal monitoring)","Accept":"text/html"})
    with urlopen(req,timeout=25) as r:
        u=urlsplit(r.geturl())
        if u.scheme!="https" or u.hostname!="leis.alesc.sc.gov.br" or u.path.rstrip("/")!="/ato-normativo/"+path:raise ValueError("REDIRECIONAMENTO")
        if r.status!=200 or r.headers.get_content_type()!="text/html":raise ValueError("RESPOSTA")
        raw=r.read(8000001)
        if len(raw)>8000000:raise ValueError("LIMITE")
        doc=normal(raw.decode(r.headers.get_content_charset() or "utf-8",errors="strict"))
        n=validate(cod,doc)
        return doc,hashlib.sha256(raw).hexdigest(),n
def collect(cod):
    first,_,_=fetch(cod)
    second,h,n=fetch(cod)
    if first!=second:raise ValueError("CAPTURAS_DIVERGENTES")
    return second,h,n
def tests():
    # A norma de dois artigos é usada apenas em testes sintéticos.
    s="LEI Nº 18.321, DE 5 DE JANEIRO DE 2022\nArt. 1º "+("Exemplo fictício. "*40)+"\nArt. 2º Exemplo.\nGovernador do Estado"
    assert validate("LI-13",s)==2
    assert validate("LI-13",s.replace("Art. 1º","[TACHADO]Art. 1º[/TACHADO]"))==2
    assert normal("<p>Art. 1º <s>Exemplo</s></p>")=="Art. 1º [TACHADO]Exemplo[/TACHADO]"
    assert normal("<p>Texto   fictício</p><script>ruído</script>")=="Texto fictício"
    for wrong in [s.replace("18.321","18.322"),s.replace("Art. 2º","Trecho"),s.replace("Governador do Estado",""),s[:40]]:
        try:validate("LI-13",wrong)
        except ValueError:pass
        else:raise AssertionError("Documento inválido aceito")
    print("INSTITUTIONAL_TESTS_PASS: 8/8",flush=True)
if __name__=="__main__":
    tests()
    for cod in SPECS:
        try:
            doc,h,n=collect(cod)
            print("SOURCE_RESULT "+json.dumps({"cod":cod,"status":"VALIDATED","url":url(cod),"article_numbers":n,"chars":len(doc),"bytes":len(doc.encode()),"normalized_sha256":hashlib.sha256(doc.encode()).hexdigest()},ensure_ascii=False),flush=True)
        except Exception as e:
            print("SOURCE_RESULT "+json.dumps({"cod":cod,"status":"NOT_VALIDATED","reason":type(e).__name__+":"+str(e)[:180]},ensure_ascii=False),flush=True)
        time.sleep(.5)
