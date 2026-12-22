"""Sentinel 1.0 — lote consolidado. Sem decisões jurídicas automáticas."""
import os,json,time,re,hashlib,subprocess,tempfile
from pathlib import Path
from datetime import datetime,timezone
from urllib.request import Request,urlopen
from urllib.parse import urlencode,urlsplit
from urllib.error import HTTPError,URLError
from probe import Reader,clean
from concurrent.futures import ThreadPoolExecutor
SPECS=json.loads(Path(__file__).with_name("registry-v1.json").read_text(encoding="utf-8"))
AUD="nexus-sentinel-v1-pemauuutnwqepxmdxrge"
ENDPOINT="https://pemauuutnwqepxmdxrge.supabase.co/functions/v1/nexus-v1-ingest"
def validate(s,text):
    plain=text.replace("[TACHADO]","").replace("[/TACHADO]","")
    flat=clean(plain)
    if len(text)<s["min_chars"] or len(text.encode())>1900000 or "\ufffd" in text:raise ValueError("TAMANHO_OU_CODIFICACAO")
    if s["identity"].casefold() not in clean(plain[:18000]).casefold():raise ValueError("IDENTIDADE")
    numbers={int(m.group(1)) for m in re.finditer(r"(?im)^[ \t]*Art\.\s*(\d{1,3})(?!\d)",plain)}
    last=s["last"]
    if last and (not {1,last}<=numbers or sum(1<=n<=last for n in numbers)<s["min_articles"]):raise ValueError("ESTRUTURA:"+str(len(numbers))+" ultimo="+str(last in numbers))
    for m in s["markers"]:
        if m.casefold() not in flat.casefold():raise ValueError("MARCADOR_AUSENTE")
    return len(numbers)
def fetch(s):
    u=urlsplit(s["url"]);req=Request(s["url"],headers={"User-Agent":"NexusSentinel/1.0 (read-only legal monitoring)","Accept":"application/pdf" if s["kind"]=="pdf" else "text/html"})
    with urlopen(req,timeout=35) as r:
        v=urlsplit(r.geturl())
        if v.scheme!="https" or v.hostname!=u.hostname or v.path.lower()!=u.path.lower() or v.query!=u.query or r.status!=200:raise ValueError("REDIRECIONAMENTO_OU_RESPOSTA")
        raw=r.read(30000001)
        if len(raw)>30000000:raise ValueError("LIMITE")
        if s["kind"]=="pdf":
            if not raw.startswith(b"%PDF-"):raise ValueError("PDF_INVALIDO")
            with tempfile.TemporaryDirectory() as td:
                p=Path(td)/"doc.pdf";p.write_bytes(raw)
                args=["pdftotext","-enc","UTF-8"]
                if s["cod"]=="LI-02":args+=["-f","37","-l","67"]
                a=subprocess.run(args+[str(p),"-"],capture_output=True,timeout=45,check=True).stdout.decode("utf-8",errors="strict")
                text="\n".join(clean(x) for x in a.splitlines() if clean(x))
        else:
            if r.headers.get_content_type()!="text/html":raise ValueError("TIPO")
            enc=r.headers.get_content_charset()
            if not enc:
                m=re.search(rb'charset\s*=\s*["\']?([a-zA-Z0-9_-]+)',raw[:16000],re.I)
                enc=m[1].decode("ascii") if m else "utf-8"
            if enc.lower() in ("iso-8859-1","latin1","latin-1"):enc="windows-1252"
            p=Reader();p.feed(raw.decode(enc,errors="strict"));p.close()
            text="\n".join(clean(x) for x in "".join(p.out).splitlines() if clean(x))
        n=validate(s,text)
        return text,hashlib.sha256(raw).hexdigest(),n
def capture(s):
    a,_,_=fetch(s);b,h,n=fetch(s)
    if a!=b:raise ValueError("CAPTURAS_DIVERGENTES")
    return b,h,n
def request(url,headers=None,data=None):
    with urlopen(Request(url,headers=headers or {},data=data),timeout=45) as r:return json.loads(r.read(65536))
def token():
    u=os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"]
    u+=("&" if "?" in u else "?")+urlencode({"audience":AUD})
    t=request(u,{"Authorization":"Bearer "+os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})["value"]
    if not isinstance(t,str) or len(t)<100:raise ValueError("OIDC indisponível")
    print("::add-mask::"+t,flush=True)
    return t
def send(data,t=None):
    h={"Content-Type":"application/json"}
    if t:h["x-nexus-oidc"]=t
    return request(ENDPOINT,h,data)
def tests():
    assert len(SPECS)==23 and len({s["cod"] for s in SPECS})==23
    assert all(s["ids"] and s["url"].startswith("https://") for s in SPECS)
    s=next(s for s in SPECS if s["cod"]=="LE-06")
    a="LEI Nº 9.455 — TESTE SINTÉTICO\n"+"\n".join("Art. "+str(i)+"º "+("Texto fictício. "*30) for i in range(1,5))
    assert validate(s,a)==4
    for invalid in [a.replace("9.455","9.456"),a.replace("Art. 4º","Ausente"),a[:100],a+"\ufffd"]:
        try:validate(s,invalid)
        except ValueError:pass
        else:raise AssertionError("Documento inválido aceito")
    print("NX1_TESTS_PASS: 7/7",flush=True)
def run(s):
    cod=s["cod"];doc=h=None;err=None;n=0
    try:doc,h,n=capture(s)
    except Exception as e:
        err="CAPTURAS_DIVERGENTES" if str(e)=="CAPTURAS_DIVERGENTES" else "COLETA_FALHOU"
        print("NX1_CAPTURE_FAILURE "+json.dumps({"cod":cod,"reason":type(e).__name__+":"+str(e)[:180]},ensure_ascii=False),flush=True)
    payload={"cod":cod,"fonte":s["url"],"bruto":h,"documento":doc,"erro":err,"coletado":datetime.now(timezone.utc).isoformat()}
    data=json.dumps(payload,ensure_ascii=False,separators=(",",":")).encode()
    try:
        t=token();r=None
        for attempt in range(3):
            try:r=send(data,t);break
            except HTTPError as e:
                if e.code not in (429,503,504) or attempt==2:raise
            except (URLError,TimeoutError):
                if attempt==2:raise
            time.sleep(2*(attempt+1))
        if not r or r.get("estado") not in ("BASELINE","SEM_ALTERACAO","POSSIVEL_ALTERACAO","FALHA"):raise ValueError("invalid result")
        replay=send(data,t)
        if replay.get("reenvio") is not True or replay.get("estado")!=r["estado"] or replay.get("hash")!=r.get("hash"):raise ValueError("replay failed")
        print("NX1_RESULT "+json.dumps({"cod":cod,**r,"articles_seen":n,"bytes":len(doc.encode()) if doc else 0,"replay":True},ensure_ascii=False),flush=True)
        return r["estado"]!="FALHA"
    except Exception as e:
        print("NX1_INGEST_FAILURE "+json.dumps({"cod":cod,"reason":type(e).__name__+":"+str(e)[:180]},ensure_ascii=False),flush=True)
        return False
def main():
    tests()
    if "--test" in __import__("sys").argv:return
    for t in (None,"not.a.token"):
        try:send(b"{}",t)
        except HTTPError as e:
            if e.code!=401:raise
        else:raise RuntimeError("unauthorized accepted")
    print("NX1_AUTH_PASS: 2/2",flush=True)
    selected=[s for s in SPECS if s["mode"]=="daily" or os.environ.get("GITHUB_EVENT_NAME")!="schedule"]
    requested=set(filter(None,os.environ.get("NX1_TARGETS","").split(",")))
    if requested:
        if not requested<={s["cod"] for s in SPECS}:raise ValueError("Alvo inválido")
        selected=[s for s in selected if s["cod"] in requested]
    # Dois trabalhadores, sem bloquear as outras normas quando uma fonte falha.
    with ThreadPoolExecutor(max_workers=2) as pool:results=list(pool.map(run,selected))
    print("NX1_SUMMARY "+json.dumps({"total":len(selected),"valid":sum(results),"failed":len(results)-sum(results)}),flush=True)
    if not all(results):raise SystemExit("Uma ou mais fontes pendentes; demais registros preservados")
if __name__=="__main__":main()
