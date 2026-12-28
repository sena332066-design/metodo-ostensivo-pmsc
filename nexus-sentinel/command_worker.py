"""Central de Comando: consome uma solicitação persistida, sem credencial estática."""
import os,json,time,importlib.util
from pathlib import Path
from datetime import datetime,timezone
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request,urlopen
from urllib.parse import urlencode
from urllib.error import HTTPError,URLError
import probe,institutional,federal,legislativo
from transport import classify
spec=importlib.util.spec_from_file_location("v1",Path(__file__).with_name("collect-v1.py"))
v1=importlib.util.module_from_spec(spec);spec.loader.exec_module(v1)
REG={s["cod"]:s for s in v1.SPECS if s["mode"]=="daily"}
CODES={"LI-01","LI-03",*institutional.SPECS,*REG}
AUD="nexus-command-pemauuutnwqepxmdxrge"
ENDPOINT="https://pemauuutnwqepxmdxrge.supabase.co/functions/v1/nexus-command"
def request(url,headers=None,data=None):
    with urlopen(Request(url,headers={"Connection":"close",**(headers or {})},data=data),timeout=40) as r:
        return json.loads(r.read(131072))
def token():
    u=os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"]
    u+=("&" if "?" in u else "?")+urlencode({"audience":AUD})
    t=request(u,{"Authorization":"Bearer "+os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})["value"]
    if not isinstance(t,str) or len(t)<100:raise ValueError("OIDC")
    print("::add-mask::"+t,flush=True);return t
def rpc(data):
    body=json.dumps(data,ensure_ascii=False,separators=(",",":")).encode()
    for attempt in range(3):
        try:return request(ENDPOINT,{"Content-Type":"application/json","x-nexus-oidc":token()},body)
        except HTTPError as e:
            if e.code not in (429,502,503,504) or attempt==2:raise
        except (URLError,TimeoutError):
            if attempt==2:raise
        time.sleep(2*(attempt+1))
def source(cod):
    if cod=="LI-01":return probe.URL
    if cod=="LI-03":return federal.URL
    if cod in institutional.SPECS:return institutional.url(cod)
    return REG[cod]["url"]
def capture(cod):
    if cod=="LI-01":
        raw,_=probe.fetch();a=probe.parse(raw)
        raw,h=probe.fetch();b=probe.parse(raw)
        if probe.compare(a,b)["status"]!="SEM_ALTERACAO":raise ValueError("CAPTURAS_DIVERGENTES")
        return json.dumps(b,ensure_ascii=False,sort_keys=True,separators=(",",":")),h
    if cod=="LI-03":return federal.collect()
    if cod in institutional.SPECS:
        d,h,_=institutional.collect(cod);return d,h
    d,h,_=v1.capture(REG[cod]);return d,h
def process(job,cod):
    d=h=None;err=None
    try:d,h=capture(cod)
    except Exception as e:
        err="CAPTURAS_DIVERGENTES" if str(e)=="CAPTURAS_DIVERGENTES" else "COLETA_FALHOU"
        print("COMMAND_CAPTURE_FAILURE",cod,classify(e),flush=True)
    data={"action":"record","id":job,"cod":cod,"fonte":source(cod),"bruto":h,"documento":d,"erro":err,"coletado":datetime.now(timezone.utc).isoformat()}
    try:
        r=rpc(data)
        if r.get("estado") not in ("BASELINE","SEM_ALTERACAO","POSSIVEL_ALTERACAO","FALHA"):raise ValueError("Resposta inválida")
        again=rpc(data)
        if again.get("reenvio") is not True or again.get("hash")!=r.get("hash") or again.get("estado")!=r.get("estado"):raise ValueError("Reenvio inválido")
        print("COMMAND_SOURCE",cod,r["estado"],flush=True)
        return r["estado"]!="FALHA"
    except Exception as e:
        print("COMMAND_INGEST_FAILURE",cod,type(e).__name__,flush=True)
        return False
def execute(job):
    codes=job.get("fontes",[])
    if len(codes)!=31 or set(codes)!=CODES:raise ValueError("Escopo divergente")
    jid=job["id"]
    print("COMMAND_START",jid,len(codes),flush=True)
    try:
        with ThreadPoolExecutor(max_workers=2) as pool:
            results=list(pool.map(lambda cod:process(jid,cod),codes))
    finally:
        final=rpc({"action":"finish","id":jid})
        print("COMMAND_FINISH "+json.dumps(final,ensure_ascii=False),flush=True)
    return final["estado"]=="complete" and all(results)
def main():
    j=rpc({"action":"claim"})
    if j.get("estado") in ("idle","busy"):print("COMMAND_"+j["estado"].upper(),flush=True);return
    if j.get("estado")!="running":raise ValueError("Claim inválido")
    if not execute(j):raise SystemExit("Varredura parcial. Consulte os registros.")
if __name__=="__main__":
    # Prioriza a fila; testes unitários de main não fazem coleta externa.
    try:main()
    finally:
        if not legislativo.run(request,token):
            raise SystemExit("Radar legislativo parcial: consulte os registros.")
