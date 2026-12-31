"""R82 candidate: four-source ingestion. Only --live performs network writes."""
import importlib.util,json,os,sys,time
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlencode
from urllib.request import Request,urlopen
from urllib.error import HTTPError,URLError
ROOT=Path(__file__).parent
_spec=importlib.util.spec_from_file_location("probe_r82",ROOT/"integral-probe.py")
probe=importlib.util.module_from_spec(_spec);_spec.loader.exec_module(probe)
mem=probe.mem
AUD="nexus-integral-r82-pemauuutnwqepxmdxrge"
ENDPOINT="https://pemauuutnwqepxmdxrge.supabase.co/functions/v1/nexus-integral-memory"
CODES={"DC-02","N82-LCP","N82-BOPM","N82-STJ-SUMULAS"}
EXPECTED={"DC-02":(216,"6c48894723917cefdfba5ef8d00f793e4f1ebdb34d55b4846a65f5d915c84f4b"),"N82-LCP":(1,"45e36ff63da147e590d0c7ed10e5eff7ad95f77fe9346907ef110668d9a57f30"),"N82-BOPM":(20,"610acb41ca6e644dc8e7900278de6ef87fb86df1524b541ca9244fa0880ec710"),"N82-STJ-SUMULAS":(676,"a749b2f68f9f670d0e495c11c3fe97feac8da2f735315e922bf40f55f5dd42b3")}
def envelope(snap,at):
    source=snap["source"];records=snap["records"]
    if source not in CODES or snap!=mem.snapshot(source,records):raise ValueError("SNAPSHOT_INVALIDO")
    payload=mem.canon(records)
    if len(payload.encode())>1900000:raise ValueError("LIMITE")
    return {"source":source,"captured_at":at,"payload":payload,"hash":snap["hash"],"error":None}
def error_envelope(source,error,at):
    if source not in CODES or error not in ("COLETA_FALHOU","CAPTURAS_DIVERGENTES","VALIDACAO_FALHOU"):raise ValueError("FALHA_INVALIDA")
    return {"source":source,"captured_at":at,"payload":None,"hash":None,"error":error}
def collect(spec):
    try:
        a,b=probe.capture(spec),probe.capture(spec)
        at=datetime.now(timezone.utc).isoformat()
        if a!=b:return error_envelope(spec["code"],"CAPTURAS_DIVERGENTES",at)
        return envelope(mem.snapshot(spec["code"],b["records"]),at)
    except Exception as e:
        print("R82_CAPTURE_FAILURE",spec["code"],type(e).__name__,flush=True)
        return error_envelope(spec["code"],"COLETA_FALHOU",datetime.now(timezone.utc).isoformat())
def request(url,headers=None,data=None):
    with urlopen(Request(url,headers=headers or {},data=data),timeout=40) as r:return json.loads(r.read(65536))
def token():
    u=os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"]
    u+=("&" if "?" in u else "?")+urlencode({"audience":AUD})
    t=request(u,{"Authorization":"Bearer "+os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})["value"]
    if not isinstance(t,str) or len(t)<100:raise RuntimeError("OIDC")
    print("::add-mask::"+t,flush=True);return t
def send(payload,t=None):
    h={"Content-Type":"application/json"}
    if t:h["x-nexus-oidc"]=t
    return request(ENDPOINT,h,json.dumps(payload,ensure_ascii=False,separators=(",",":")).encode())
def submit(payload):
    t=token()
    for i in range(2):
        try:
            r=send(payload,t);break
        except HTTPError as e:
            if e.code not in (502,503,504) or i:raise
        except (TimeoutError,URLError):
            if i:raise
        time.sleep(3)
    if r.get("status") not in ("BASELINE","SEM_ALTERACAO","POSSIVEL_ALTERACAO","FALHA") or r.get("hash")!=payload["hash"]:raise ValueError("RESPOSTA")
    if (r["status"]=="FALHA")!=(payload["error"] is not None):raise ValueError("STATUS_DIVERGENTE")
    replay=send(payload,t)
    if replay.get("replay") is not True or any(r.get(k)!=replay.get(k) for k in ("status","hash","previous_hash","changes")):raise ValueError("REPLAY")
    print("R82_MEMORY_RESULT "+json.dumps({"source":payload["source"],**r,"replay_verified":True}),flush=True)
    return r
def offline(directory):
    d=Path(directory);assert {p.stem for p in d.glob("*.json")}==CODES
    total=0
    for code,(count,h) in EXPECTED.items():
        snap=json.loads((d/(code+".json")).read_text(encoding="utf-8"))
        e=envelope(snap,"2026-12-28T16:39:43+00:00");assert snap["count"]==count and e["hash"]==h
        assert json.loads(e["payload"])==snap["records"];total+=count
        bad={**snap,"hash":"0"*64}
        try:envelope(bad,e["captured_at"])
        except ValueError:pass
        else:raise AssertionError("invalid hash")
        assert error_envelope(code,"COLETA_FALHOU",e["captured_at"])["payload"] is None
    assert total==913
    print("R82_ARTIFACT_CONTRACT_PASS "+json.dumps({"sources":4,"records":total,"checks":17}),flush=True)
def main():
    if len(sys.argv)==3 and sys.argv[1]=="--offline":offline(sys.argv[2]);return
    args=sys.argv[1:]
    if args==["--live"]: selected=CODES
    elif len(args)==3 and args[:2]==["--live","--source"] and args[2] in CODES: selected={args[2]}
    else:raise SystemExit("Explicit mode required")
    if os.environ.get("GITHUB_REF")!="refs/heads/main" or os.environ.get("GITHUB_WORKFLOW_REF")!="sena332066-design/metodo-ostensivo-pmsc/.github/workflows/nexus-integral-memory.yml@refs/heads/main":raise SystemExit("OFFICIAL_WORKFLOW_REQUIRED")
    probe.tests();mem.tests()
    specs=[s for s in probe.SPECS if s["code"] in CODES];assert len(specs)==4
    # Authentication is checked before body parsing. Do not send a large
    # document to a request intentionally rejected without reading its body.
    for t in (None,"not.a.token"):
        try:send({},t)
        except HTTPError as e:
            if e.code!=401:raise
        else:raise RuntimeError("unauthorized accepted")
    print("R82_AUTH_PASS 2",flush=True)
    failed=[]
    for s in specs:
        if s["code"] not in selected:continue
        try:
            payload=collect(s)
            if submit(payload)["status"]=="FALHA":failed.append(s["code"])
        except Exception as e:
            print("R82_INGEST_FAILURE",s["code"],type(e).__name__,flush=True);failed.append(s["code"])
    if failed:raise SystemExit("Falhas: "+",".join(failed))
if __name__=="__main__":main()
