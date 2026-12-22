"""Sentinel 0.6: coletas independentes, OIDC e idempotência por norma."""
import os,json,time
from datetime import datetime,timezone
from urllib.request import Request,urlopen
from urllib.parse import urlencode
from urllib.error import HTTPError,URLError
from federal import URL,collect,tests
SPECS=['LI-03']
def url(cod):return URL
AUD="nexus-sentinel-federal-pemauuutnwqepxmdxrge"
ENDPOINT="https://pemauuutnwqepxmdxrge.supabase.co/functions/v1/nexus-federal-ingest"
def request(url,headers=None,data=None,timeout=40):
    h={"Connection":"close",**(headers or {})}
    with urlopen(Request(url,headers=h,data=data),timeout=timeout) as r:return json.loads(r.read(65536))
def token():
    u=os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"]
    u+=("&" if "?" in u else "?")+urlencode({"audience":AUD})
    t=request(u,{"Authorization":"Bearer "+os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})["value"]
    if not isinstance(t,str) or len(t)<100:raise ValueError("OIDC indisponível")
    print("::add-mask::"+t,flush=True)
    return t
def send(data,t=None,timeout=40):
    h={"Content-Type":"application/json"}
    if t:h["x-nexus-oidc"]=t
    return request(ENDPOINT,h,data,timeout)
def main():
    tests()
    failed=[]
    for i,cod in enumerate(SPECS):
        doc=h=None;err=None
        try:doc,h=collect()
        except Exception as e:
            err="CAPTURAS_DIVERGENTES" if str(e)=="CAPTURAS_DIVERGENTES" else "COLETA_FALHOU"
            print("CAPTURE_FAILURE",cod,type(e).__name__,str(e)[:150],flush=True)
        payload={"cod":cod,"fonte":url(cod),"bruto":h,"documento":doc,"erro":err,"coletado":datetime.now(timezone.utc).isoformat()}
        data=json.dumps(payload,ensure_ascii=False,separators=(",",":")).encode()
        try:
            if i==0:
                for t in (None,"not.a.token"):
                    # Probes test authorization, not the full legal document.
                    # Do not transmit the document in an intentionally rejected request.
                    for attempt in range(2):
                        try:send(b"{}",t,timeout=15)
                        except HTTPError as e:
                            if e.code!=401:raise
                            print("AUTH_PROBE_REJECTED", "missing" if t is None else "invalid", flush=True)
                            break
                        except (URLError,TimeoutError):
                            if attempt==1:raise
                            time.sleep(2)
                        else:raise RuntimeError("unauthorized accepted")
                print("AUTH_TESTS_PASS: 2/2",flush=True)
            t=token()
            result=None
            for attempt in range(3):
                try:result=send(data,t);break
                except HTTPError as e:
                    if e.code not in (429,503,504) or attempt==2:raise
                except (URLError,TimeoutError):
                    if attempt==2:raise
                time.sleep(2*(attempt+1))
            if not result or result.get("estado") not in ("BASELINE","SEM_ALTERACAO","POSSIVEL_ALTERACAO","FALHA"):raise ValueError("invalid result")
            replay=send(data,t)
            if replay.get("reenvio") is not True or replay.get("estado")!=result["estado"] or replay.get("hash")!=result.get("hash"):raise ValueError("replay failed")
            print("FEDERAL_RESULT "+json.dumps({"cod":cod,**result,"replay":True},ensure_ascii=False),flush=True)
            if result["estado"]=="FALHA":failed.append(cod)
        except Exception as e:
            print("INGEST_FAILURE",cod,type(e).__name__,str(e)[:150],flush=True)
            failed.append(cod)
        time.sleep(.5)
    if failed:raise SystemExit("Falhas: "+",".join(failed))
if __name__=="__main__":main()
