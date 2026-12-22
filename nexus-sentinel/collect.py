"""Coleta agendada LI-01. OIDC de curta duração, sem credenciais do Supabase."""
import json,os,sys,time
from datetime import datetime,timezone
from urllib.request import Request,urlopen
from urllib.parse import urlencode
from urllib.error import HTTPError,URLError
from probe import fetch,parse,compare,tests,URL
AUD="nexus-sentinel-li01-pemauuutnwqepxmdxrge"
ENDPOINT="https://pemauuutnwqepxmdxrge.supabase.co/functions/v1/nexus-sentinel-ingest"
def request(url, headers=None, data=None, timeout=30):
    with urlopen(Request(url,headers=headers or {},data=data),timeout=timeout) as r:
        return json.loads(r.read(65536))
def send(data,token=None):
    h={"Content-Type":"application/json"}
    if token is not None:h["x-nexus-oidc"]=token
    return request(ENDPOINT,h,data)
def negative_tests(data):
    for token in (None,"not.a.token"):
        try:send(data,token)
        except HTTPError as e:
            if e.code!=401:raise RuntimeError("Unexpected auth status "+str(e.code)) from None
        else:raise RuntimeError("Unauthorized request accepted")
    print("AUTH_TESTS_PASS: 2/2",flush=True)
def main():
    tests()
    payload={"fonte":URL,"bruto":None,"documento":None,"erro":None,"coletado":None}
    try:
        raw,h=fetch(); a=parse(raw)
        raw2,h2=fetch(); b=parse(raw2)
        if compare(a,b)["status"]!="SEM_ALTERACAO":
            payload["erro"]="CAPTURAS_DIVERGENTES"
        else:
            payload["documento"]=json.dumps(b,ensure_ascii=False,sort_keys=True,separators=(",",":"))
            payload["bruto"]=h2
    except Exception:
        payload["erro"]="COLETA_FALHOU"
    payload["coletado"]=datetime.now(timezone.utc).isoformat()
    data=json.dumps(payload,ensure_ascii=False,separators=(",",":")).encode("utf-8")
    negative_tests(data)
    u=os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"]
    u+=("&" if "?" in u else "?")+urlencode({"audience":AUD})
    token=request(u,{"Authorization":"Bearer "+os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})["value"]
    if not isinstance(token,str) or len(token)<100:raise RuntimeError("OIDC indisponível")
    print("::add-mask::"+token,flush=True)
    result=None
    for attempt in range(3):
        try:
            result=send(data,token)
            break
        except HTTPError as e:
            print("INGEST_HTTP_STATUS",e.code,flush=True)
            if e.code not in (429,503,504) or attempt==2:raise RuntimeError("Registro recusado: "+str(e.code)) from None
        except (URLError,TimeoutError):
            if attempt==2:raise RuntimeError("Registro indisponível") from None
        time.sleep(2*(attempt+1))
    if not result or result.get("estado") not in ("BASELINE","SEM_ALTERACAO","POSSIVEL_ALTERACAO","FALHA"):
        raise RuntimeError("Resposta inválida")
    print("NEXUS_RESULT "+json.dumps(result,ensure_ascii=False),flush=True)
    if result["estado"]=="FALHA":raise SystemExit("Falha registrada; última versão válida preservada")
    # Mesmo conteúdo e mesmo token: nenhuma segunda consulta ou alerta.
    replay=send(data,token)
    if replay.get("reenvio") is not True or replay.get("estado")!=result["estado"] or replay.get("hash")!=result.get("hash"):
        raise RuntimeError("Reenvio não idempotente")
    print("REPLAY_TEST_PASS: 1/1",flush=True)
if __name__=="__main__":main()
