"""Nexus Integral R82: qualification only; no credentials, persistence or alerts."""
import json,re,hashlib,sys,unicodedata,os

from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request,build_opener,HTTPRedirectHandler
from concurrent.futures import ThreadPoolExecutor
from probe import Reader,clean
import importlib.util as _il
_mem=_il.spec_from_file_location('integral_memory',Path(__file__).with_name('integral-memory.py'))
mem=_il.module_from_spec(_mem)
_mem.loader.exec_module(mem)
import importlib.util
_spec=importlib.util.spec_from_file_location('juris_probe',Path(__file__).with_name('jurisprudencia-probe.py'))
juris=importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(juris)

ROOT=Path(__file__).parent
SPECS=json.loads((ROOT/"integral-sources.json").read_text(encoding="utf-8"))
MATRIX=json.loads((ROOT/"integral-coverage.json").read_text(encoding="utf-8"))
HOSTS={urlsplit(s["url"]).hostname for s in SPECS}
MAX=24_000_000
def safe(url):
    u=urlsplit(url)
    if u.scheme!="https" or u.hostname not in HOSTS or u.username or u.password or u.port not in (None,443):raise ValueError("URL_NAO_AUTORIZADA")
    return u
class Redirect(HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        a,b=safe(req.full_url),safe(newurl)
        if a.hostname!=b.hostname:raise ValueError("REDIRECIONAMENTO_ENTRE_HOSTS")
        return super().redirect_request(req,fp,code,msg,headers,newurl)
def fetch(spec):
    u=safe(spec["url"])
    req=Request(spec["url"],headers={"User-Agent":"NexusIntegral/1.0 (read-only source qualification)","Accept":"text/html,application/pdf"})
    with build_opener(Redirect()).open(req,timeout=25) as r:
        v=safe(r.geturl())
        if v.hostname!=u.hostname or r.status!=200:raise ValueError("RESPOSTA_INVALIDA")
        raw=r.read(MAX+1)
        if not raw or len(raw)>MAX:raise ValueError("TAMANHO")
        return raw,r.headers.get_content_charset(),r.headers.get_content_type()
def text_of(raw,enc):
    if enc:html=raw.decode(enc,errors="strict")
    else:
        try:html=raw.decode("utf-8-sig",errors="strict")
        except UnicodeError:html=raw.decode("windows-1252",errors="strict")
    p=Reader();p.feed(html);p.close()
    return "\n".join(clean(l) for l in "".join(p.out).splitlines() if clean(l))
def sha(raw):return hashlib.sha256(raw).hexdigest()
def ce(text,minlen=100000):
    if not re.search(r"CONSTITUIÇÃO DO ESTADO DE SANTA CATARINA DE 1989",text[:600],re.I):raise ValueError("IDENTIDADE_CE")
    edition=re.search(r"Atualizada\s+até\s+EC\s*/\s*(\d+)",text[:1500],re.I)
    if not edition:raise ValueError("EDICAO_NAO_CONFIRMADA")
    if len(text)<minlen:raise ValueError("CE_TRUNCADA")
    # Keep old wordings and annotations. Check required articles; do not deduplicate legal text.
    main=re.split(r"(?im)^ATO DAS DISPOSIÇÕES CONSTITUCIONAIS TRANSITÓRIAS\s*$",text,maxsplit=1)
    if len(main)!=2 or len(main[1])<500:raise ValueError("ADCT_AUSENTE")
    plain=main[0].replace("[TACHADO]","").replace("[/TACHADO]","")
    found={m.group(1)+(("-"+m.group(2).upper()) if m.group(2) else "") for m in re.finditer(r"(?im)^Art\.\s*(\d{1,3})(?:\s*[-–]\s*([A-Z]))?(?=[º°.\s])",plain)}
    required={str(i) for i in list(range(1,41))+list(range(50,77))+[90]+list(range(105,110))}|{"109-A","109-B","109-C","196"}
    if required-found:raise ValueError("ARTIGOS_ALVO_AUSENTES:"+",".join(sorted(required-found)))
    return {"edition":int(edition.group(1)),"required":len(required),"chars":len(text),"sha256":sha(text.encode()),"scope":"CE_TEXTO_INTEGRAL_CANDIDATO"}
def capture(spec):
    raw,enc,mime=fetch(spec)
    k=spec["kind"]
    if k=="pdf_download":
        if mime!="application/pdf" or not raw.startswith(b"%PDF-") or b"%%EOF" not in raw[-2048:]:raise ValueError("PDF_INVALIDO")
        return {"bytes":len(raw),"sha256":sha(raw),"scope":"DOWNLOAD_PDF_APENAS"}
    if mime!="text/html":raise ValueError("TIPO_HTML")
    txt=text_of(raw,enc)
    if re.search(r"access denied|request rejected|just a moment|captcha",txt[:1000],re.I):raise ValueError("BLOQUEIO")
    if k=="ce_html":return {**ce(txt),"records":mem.ce_records(txt)}
    if k=="stj_records":
        recent,encoding,kind=fetch({"url":"https://scon.stj.jus.br/SCON/pesquisar.jsp?b=SUMU"})
        if kind!="text/html":raise ValueError("STJ_INDICE_TIPO")
        latest=mem.stj_latest(text_of(recent,encoding))
        rows=mem.stj(txt,latest)
        return {"records":rows,"scope":"SEQUENCIA_CONFERIDA_COM_INDICE_RECENTE","latest":latest,"canceladas_explicitas":sum(r["status"]=="CANCELADA_EXPLICITA" for r in rows.values())}
    if k=="lcp_html":return {"records":mem.lcp(txt),"scope":"LCP_TEXTO_CANDIDATO"}
    if k=="bopm_index":
        if "Boletim Oficial" not in txt:raise ValueError("IDENTIDADE_BOPM")
        entries=set(re.findall(r"(?:BOPM|BEPM)\s*/\s*\d{4}\s*/\s*\d+",txt,re.I))
        if len(entries)<5:raise ValueError("INDICE_BOPM_INCOMPLETO")
        rows=mem.bopm(txt)
        return {"entries":len(rows),"records":rows,"scope":"INDICE_PAGINA_INICIAL_COM_DATAS"}
    if spec["identity"].casefold() not in txt.casefold() or len(txt)<500:raise ValueError("IDENTIDADE_HTML")
    return {"chars":len(txt),"sha256":sha(txt.encode()),"scope":"HTML_IDENTIDADE_APENAS"}
def qualify(s):
    try:
        a,b=capture(s),capture(s)
        if a!=b:raise ValueError("CAPTURAS_DIVERGENTES")
        records=b.pop("records",None)
        if records is not None:
            snap=mem.snapshot(s["code"],records)
            target=Path(os.environ["RUNNER_TEMP"])/"nexus-integral-r82"
            target.mkdir(parents=True,exist_ok=True)
            (target/(s["code"]+".json")).write_text(mem.canon(snap),encoding="utf-8")
            b.update(snapshot_hash=snap["hash"],record_count=snap["count"])
        result={"code":s["code"],"status":"CAPTURA_CANDIDATA_VALIDADA",**b}
    except Exception as e:result={"code":s["code"],"status":"PENDENTE","reason":type(e).__name__+":"+str(e)[:160]}
    print("INTEGRAL_SOURCE "+json.dumps(result,ensure_ascii=False),flush=True)
    return result
def tests():
    rows=MATRIX["records"]
    assert len(rows)==179 and len({r["id"] for r in rows})==179
    assert set(r["id"] for r in rows)=={"#%03d"%i for i in range(1,180)}
    assert sum(r["category"]=="VINCULO_PROGRAMADO" for r in rows)==120
    assert sum(r["category"]=="NAO_JURIDICO" for r in rows)==35
    assert sum(r["category"]=="CANDIDATO_INDIRETO" for r in rows)==17
    assert sum(r["category"]=="REFERENCIA_SEM_COLETA" for r in rows)==5
    assert sum(r["category"]=="JURISPRUDENCIA_PROPRIA" for r in rows)==2
    f="CONSTITUIÇÃO DO ESTADO DE SANTA CATARINA DE 1989\nAtualizada até EC/103\n"+"\n".join("Art. "+str(i)+". Exemplo técnico fictício." for i in range(1,197))+"\nArt. 109-A. Exemplo.\nArt.109-B. Exemplo.\nArt.109-C. Exemplo.\nATO DAS DISPOSIÇÕES CONSTITUCIONAIS TRANSITÓRIAS\n"+("Exemplo técnico. "*50)
    assert ce(f,1)["edition"]==103
    for bad in (f.replace("Art.109-C.","Trecho"),f.replace("EC/103","EC desconhecida"),f.replace("ATO DAS DISPOSIÇÕES CONSTITUCIONAIS TRANSITÓRIAS","Outro título"),f.replace("CONSTITUIÇÃO DO ESTADO DE SANTA CATARINA DE 1989","Norma fictícia")):
        try:ce(bad,1)
        except ValueError:pass
        else:raise AssertionError("CE inválida aceita")
    for u in ("http://leis.alesc.sc.gov.br/","https://example.invalid/","https://user@leis.alesc.sc.gov.br/"):
        try:safe(u)
        except ValueError:pass
        else:raise AssertionError("URL inválida aceita")
    print("INTEGRAL_CONTRACT_PASS 15",flush=True)
def main():
    tests()
    mem.tests()
    with ThreadPoolExecutor(max_workers=2) as pool:
        results=list(pool.map(qualify,SPECS))
    # Reuse original official STF/STJ index qualification. These are not complete datasets.
    j=[]  # STF bloqueado; não repetir 403. STJ já possui qualificador por registro.
    with ThreadPoolExecutor(max_workers=2) as pool:
        for r in pool.map(juris.qualify,j):
            print("INTEGRAL_JURIS "+json.dumps(r,ensure_ascii=False),flush=True)
    print("INTEGRAL_SUMMARY "+json.dumps({"candidate_sources":len(results),"candidate_validated":sum(x["status"]=="CAPTURA_CANDIDATA_VALIDADA" for x in results),"production_added":0}),flush=True)
if __name__=="__main__":main()
