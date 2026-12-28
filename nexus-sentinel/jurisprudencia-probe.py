"""Nexus Integral - qualifica fontes publicas, sem escrita ou alerta de producao.
Resultado de acesso e estrutura nao certifica completude, vigencia nem relevancia.
"""
import csv,io,json,re,hashlib,unicodedata,sys
from pathlib import Path
from html.parser import HTMLParser
from urllib.request import Request,urlopen
from urllib.parse import urlsplit
from concurrent.futures import ThreadPoolExecutor

SPECS=json.loads(Path(__file__).with_name("jurisprudencia-registry.json").read_text(encoding="utf-8"))
ALLOWED={"portal.stf.jus.br","scon.stj.jus.br","dadosabertos.web.stj.jus.br"}
MAX=16000000
class Reader(HTMLParser):
    def __init__(self):super().__init__(convert_charrefs=True);self.parts=[];self.skip=0
    def handle_starttag(self,t,a):
        if t in ("script","style","noscript"):self.skip+=1
        if t in ("p","div","li","tr","h1","h2","h3","br","td","a"):self.parts.append("\n")
    def handle_endtag(self,t):
        if t in ("script","style","noscript"):self.skip=max(0,self.skip-1)
        if t in ("p","div","li","tr","h1","h2","h3","td","a"):self.parts.append("\n")
    def handle_data(self,d):
        if not self.skip:self.parts.append(d)
def clean(s):return re.sub(r"\s+"," ",unicodedata.normalize("NFC",s)).strip()
def digest(obj):return hashlib.sha256(json.dumps(obj,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode()).hexdigest()
def safe_url(url):
    u=urlsplit(url)
    if u.scheme!="https" or u.hostname not in ALLOWED or u.username or u.password or u.port not in (None,443):raise ValueError("HOST_NAO_AUTORIZADO")
    return u
def fetch(url):
    u=safe_url(url)
    req=Request(url,headers={"User-Agent":"NexusIntegral/1.0 (read-only official-source qualification)","Accept":"text/html,application/json,text/csv"})
    with urlopen(req,timeout=20) as r:
        v=safe_url(r.geturl())
        if v.hostname!=u.hostname or r.status!=200:raise ValueError("REDIRECIONAMENTO")
        raw=r.read(MAX+1)
        if not raw or len(raw)>MAX:raise ValueError("LIMITE")
        return raw,r.headers.get_content_charset(),r.headers.get_content_type()
def decode(raw,encoding=None):
    if encoding:
        return raw.decode(encoding,errors="strict")
    for enc in ("utf-8-sig","windows-1252"):
        try:return raw.decode(enc,errors="strict")
        except UnicodeError:pass
    raise ValueError("CODIFICACAO")
def html_rows(spec,html):
    p=Reader();p.feed(html);p.close();txt=clean(" ".join(p.parts))
    if spec["identity"].casefold() not in txt.casefold() or re.search(r"access denied|request rejected|captcha|just a moment|comunicado de manutenção",txt[:2000],re.I):raise ValueError("IDENTIDADE_OU_BLOQUEIO")
    ids=set(re.findall(spec["pattern"],txt))
    if len(ids)<spec["min_ids"]:raise ValueError("INDICE_INCOMPLETO:"+str(len(ids)))
    return {"kind":"html","entries":len(ids),"hash":digest(txt),"min":min(map(int,ids)),"max":max(map(int,ids)),"scope":"INDICE_NAO_CERTIFICADO"}
def csv_rows(spec,text):
    reader=csv.DictReader(io.StringIO(text.lstrip("\ufeff"),newline=""),delimiter=spec.get("delimiter",","),strict=True)
    fields=reader.fieldnames or []
    if len(fields)<4 or spec["key"] not in fields or len(fields)!=len(set(fields)):raise ValueError("ESQUEMA")
    if spec.get("required_fields") and fields!=spec["required_fields"]:raise ValueError("ESQUEMA_ALTERADO")
    rows={};total=0
    for row in reader:
        if None in row or any(v is None for v in row.values()):raise ValueError("LINHA_TRUNCADA")
        key=row[spec["key"]].strip()
        if not re.fullmatch(r"\d+",key):raise ValueError("CHAVE_INVALIDA")
        record={k:unicodedata.normalize("NFC",v.replace("\r\n","\n").replace("\r","\n")) for k,v in row.items()}
        rows.setdefault(key,[]).append(record);total+=1
    if len(rows)<spec["min_ids"] or total<spec.get("min_rows",spec["min_ids"]):raise ValueError("QUANTIDADE_INSUFICIENTE")
    for group in rows.values():
        group.sort(key=lambda r:json.dumps(r,ensure_ascii=False,sort_keys=True,separators=(",",":")))
    return rows,fields
def difference(old,new):
    return {"added":sorted(new.keys()-old.keys()),"removed":sorted(old.keys()-new.keys()),"changed":sorted(k for k in old.keys()&new.keys() if old[k]!=new[k])}
def collect(spec):
    raw,enc,mime=fetch(spec["url"])
    if spec["kind"]=="html":
        if mime!="text/html":raise ValueError("TIPO")
        return html_rows(spec,decode(raw,enc))
    if mime!="application/json":raise ValueError("TIPO_METADATA")
    meta=json.loads(raw)
    r=meta.get("result",{})
    if meta.get("success") is not True or r.get("id")!=spec["resource_id"] or r.get("package_id")!=spec["package_id"] or str(r.get("format")).lower()!="csv":raise ValueError("RECURSO_DIVERGENTE")
    safe_url(r["url"])
    raw,enc,mime=fetch(r["url"])
    if mime not in ("text/csv","application/octet-stream","application/csv","text/plain"):raise ValueError("TIPO_CSV")
    rows,fields=csv_rows(spec,decode(raw,enc))
    return {"kind":"csv","entries":len(rows),"rows":sum(map(len,rows.values())),"groups_multiple":sum(len(g)>1 for g in rows.values()),"hash":digest(rows),"fields":fields,"last_modified":r.get("last_modified"),"scope":"RECURSO_OFICIAL_NAO_CERTIFICADO"}
def qualify(spec):
    try:
        a=collect(spec);b=collect(spec)
        if a["hash"]!=b["hash"] or a["entries"]!=b["entries"]:raise ValueError("CAPTURAS_DIVERGENTES")
        return dict(cod=spec["cod"],state="CAPTURA_VALIDADA",**b)
    except Exception as e:
        return dict(cod=spec["cod"],state="PENDENTE",reason=type(e).__name__+":"+str(e)[:160])
def tests():
    s={"identity":"Tribunal fictício","pattern":r"Súmula\s+(\d+)","min_ids":2}
    assert html_rows(s,"<h1>Tribunal fictício</h1><p>Súmula 1</p><p>Súmula 2</p>")["entries"]==2
    count=1
    for bad in ["<h1>Tribunal fictício</h1><p>Súmula 1</p>","<h1>Access denied Tribunal fictício</h1><p>Súmula 1 e Súmula 2</p>"]:
        try:html_rows(s,bad)
        except ValueError:count+=1
        else:raise AssertionError("HTML invalido aceito")
    spec={"key":"sequencialPrecedente","min_ids":2,"min_rows":3,"delimiter":",","required_fields":["sequencialPrecedente","tema","tese","situacao"]}
    a='sequencialPrecedente,tema,tese,situacao\n1,1,"Texto fictício, com vírgula",julgado\n1,1,"Outra linha\ncom quebra",julgado\n2,2,Texto exemplo,afetado\n'
    old,fields=csv_rows(spec,a)
    assert len(old)==2 and len(old["1"])==2 and sum(map(len,old.values()))==3;count+=1
    assert any("com vírgula" in row["tese"] for row in old["1"]);count+=1
    assert any("\n" in row["tese"] for row in old["1"]);count+=1
    new,_=csv_rows(spec,a.replace("afetado","julgado"))
    assert difference(old,new)=={"added":[],"removed":[],"changed":["2"]};count+=1
    reordered=fields
    stream=io.StringIO(newline="");w=csv.DictWriter(stream,fieldnames=fields);w.writeheader()
    for row in reversed([r for group in old.values() for r in group]):w.writerow(row)
    assert digest(csv_rows(spec,stream.getvalue())[0])==digest(old);count+=1
    assert difference(old,{"3":[],"1":old["1"]})=={"added":["3"],"removed":["2"],"changed":[]};count+=1
    extra,_=csv_rows(spec,a+'1,1,Texto adicional,julgado\n')
    assert len(extra["1"])==3 and difference(old,extra)["changed"]==["1"];count+=1
    removed,_=csv_rows({**spec,"min_rows":2},a.replace('1,1,"Outra linha\ncom quebra",julgado\n',''))
    assert difference(old,removed)["changed"]==["1"];count+=1
    dup,_=csv_rows(spec,a+'2,2,Texto exemplo,afetado\n')
    assert len(dup["2"])==2 and difference(old,dup)["changed"]==["2"];count+=1
    assert csv_rows(spec,"\ufeff"+a)[0]==old;count+=1
    for invalid in [a.replace("2,2,Texto exemplo,afetado","X,2,Texto exemplo,afetado"),a.replace("2,2,Texto exemplo,afetado","2,2"),a.split("\n")[0]+"\n",a.replace("sequencialPrecedente","chave"),a.replace("tema,tese","tese,tema"),a.replace("2,2,Texto exemplo,afetado","2,2,Texto exemplo,afetado,extra"),a.replace("2,2,Texto exemplo,afetado",'2,2,"Texto exemplo,afetado')]:
        try:csv_rows(spec,invalid)
        except (ValueError,csv.Error):count+=1
        else:raise AssertionError("CSV invalido aceito")
    for invalid in ["http://portal.stf.jus.br/","https://example.com/","https://user@portal.stf.jus.br/"]:
        try:safe_url(invalid)
        except ValueError:count+=1
        else:raise AssertionError("Host invalido")
    assert len(SPECS)==5 and len({x["cod"] for x in SPECS})==5;count+=1
    print("JURIS_TEST_PASS",count,flush=True)

def diagnose_csv():
    spec=next(s for s in SPECS if s["kind"]=="csv_resource")
    try:
        raw,enc,mime=fetch(spec["url"]);meta=json.loads(raw);r=meta["result"]
        if meta.get("success") is not True or r.get("id")!=spec["resource_id"] or r.get("package_id")!=spec["package_id"]:raise ValueError("RECURSO_DIVERGENTE")
        raw,enc,mime=fetch(r["url"]);txt=decode(raw,enc).lstrip("\ufeff")
        from collections import Counter
        print("JURIS_HEADER",json.dumps(txt.splitlines()[0][:1500],ensure_ascii=False),flush=True)
        for delim in (";",",","\t"):
            for esc in (None,"\\"):
                try:
                    reader=csv.reader(io.StringIO(txt,newline=""),delimiter=delim,escapechar=esc,strict=True)
                    fields=next(reader);rawrows=list(reader)
                    if spec["key"] not in fields:continue
                    index=fields.index(spec["key"])
                    counts=Counter(row[index].strip() for row in rawrows if len(row)==len(fields))
                    invalid=[k for k in counts if not re.fullmatch(r"\d+",k)]
                    dup=[k for k,n in counts.items() if n>1]
                    d={"delimiter":delim,"escape":esc,"fields":fields,"rows":len(rawrows),"widths":dict(Counter(map(len,rawrows))),"distinct":len(counts),"invalid_distinct":len(invalid),"invalid_shapes":dict(Counter(re.sub(r"[0-9]","D",re.sub(r"[A-Za-z]","A",k))[:40] for k in invalid).most_common(8)),"duplicate_groups":len(dup),"duplicates_identical":sum(len({digest(row) for row in rawrows if len(row)==len(fields) and row[index].strip()==k})==1 for k in dup[:100]),"last_modified":r.get("last_modified")}
                    print("JURIS_CSV_DIAGNOSTIC",json.dumps(d,ensure_ascii=False),flush=True)
                except (ValueError,csv.Error) as e:print("JURIS_DIALECT_PENDING",repr(delim),repr(esc),type(e).__name__,str(e)[:100],flush=True)
    except Exception as e:print("JURIS_DIAGNOSTIC_PENDING",type(e).__name__,str(e)[:100],flush=True)

if __name__=="__main__":
    tests()
    if "--test" not in sys.argv:
        active=[x for x in SPECS if x["tribunal"]=="STJ"]
        with ThreadPoolExecutor(max_workers=2) as pool: results=list(pool.map(qualify,active))
        results += [dict(cod=x["cod"],state="PENDENTE",reason="HTTP_403_ANTERIOR_NAO_REPETIDO") for x in SPECS if x["tribunal"]!="STJ"]
        for x in results:print("JURIS_SOURCE",json.dumps(x,ensure_ascii=False),flush=True)
        print("JURIS_SUMMARY",json.dumps({"candidates":len(results),"validated":sum(x["state"]=="CAPTURA_VALIDADA" for x in results),"pending":sum(x["state"]=="PENDENTE" for x in results)}),flush=True)
