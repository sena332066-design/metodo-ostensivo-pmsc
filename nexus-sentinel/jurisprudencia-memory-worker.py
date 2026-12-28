"""Importa a linha de base oficial do STJ em memoria isolada, com OIDC.
Nao escreve em aulas, questoes, estado de estudo ou alertas legados."""
import importlib.util,json,os,hashlib,time
from datetime import datetime,timezone
from urllib.request import Request,urlopen
from urllib.parse import urlencode
from urllib.error import HTTPError,URLError
from pathlib import Path
spec=importlib.util.spec_from_file_location("probe",Path(__file__).with_name("jurisprudencia-probe.py"))
probe=importlib.util.module_from_spec(spec);spec.loader.exec_module(probe)
AUD="nexus-juris-pemauuutnwqepxmdxrge"
URL="https://pemauuutnwqepxmdxrge.supabase.co/functions/v1/nexus-juris-memory"
def canonical(x):return json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(",",":"))
def hashtext(s):return hashlib.sha256(s.encode("utf-8")).hexdigest()
def token():
    u=os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"];u+=("&" if "?" in u else "?")+urlencode({"audience":AUD})
    with urlopen(Request(u,headers={"Authorization":"Bearer "+os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]}),timeout=20) as r:t=json.loads(r.read(65536))["value"]
    if not isinstance(t,str) or len(t)<100:raise ValueError("OIDC")
    print("::add-mask::"+t,flush=True);return t
def send(action,data,auth=True):
    body=canonical({"action":action,"data":data}).encode()
    if len(body)>1700000:raise ValueError("LOTE_LIMITE")
    for i in range(3):
        headers={"Content-Type":"application/json","Connection":"close"}
        if auth:headers["x-nexus-oidc"]=token()
        try:
            with urlopen(Request(URL,headers=headers,data=body),timeout=45) as r:return json.loads(r.read(65536))
        except HTTPError as e:
            if e.code not in (429,503,504) or i==2:raise
        except (URLError,TimeoutError):
            if i==2:raise
        time.sleep(i+1)
def collect():
    s=next(s for s in probe.SPECS if s["cod"]=="JU-STJ-02")
    raw,enc,mime=probe.fetch(s["url"])
    if mime!="application/json":raise ValueError("TIPO_METADATA")
    meta=json.loads(raw);r=meta.get("result",{})
    if meta.get("success") is not True or r.get("id")!=s["resource_id"] or r.get("package_id")!=s["package_id"] or str(r.get("format")).lower()!="csv":raise ValueError("RECURSO_DIVERGENTE")
    raw,enc,mime=probe.fetch(r["url"])
    if mime not in ("text/csv","application/octet-stream","application/csv","text/plain"):raise ValueError("TIPO_CSV")
    rows,_=probe.csv_rows(s,probe.decode(raw,enc))
    return rows
def run():
    probe.tests()
    try:send("begin",{},False)
    except HTTPError as e:
        if e.code!=401:raise
    else:raise ValueError("AUTH_NOT_ENFORCED")
    print("JURIS_MEMORY_AUTH_PASS",flush=True)
    start=send("start",{})
    if start["status"]!="RUNNING":raise ValueError("TENTATIVA_ENCERRADA")
    a=collect();b=collect()
    if probe.digest(a)!=probe.digest(b):raise ValueError("CAPTURAS_DIVERGENTES")
    rows=sum(map(len,b.values()))
    items=[{"key":k,"payload":canonical(b[k])} for k in sorted(b)]
    manifest=hashtext("\n".join(x["key"]+":"+hashtext(x["payload"]) for x in items))
    info={"captured_at":datetime.now(timezone.utc).isoformat(),"groups":len(items),"rows":rows,"manifest":manifest}
    cmp=send("compare",info)
    if cmp["status"]=="SEM_ALTERACAO":
        if cmp.get("groups")!=len(items) or cmp.get("rows")!=rows:raise ValueError("CONTAGEM")
        print("JURIS_UNCHANGED_PASS",json.dumps({**cmp,"manifest":manifest,"no_duplicate_snapshot":True}),flush=True);return
    if cmp["status"]!="IMPORTAR":raise ValueError("COMPARACAO")
    start=send("begin",info)
    if start["status"]!="STAGING":raise ValueError("INICIO")
    batches=[];batch=[]
    for item in items:
        if len(item["payload"].encode())>500000:raise ValueError("GRUPO_LIMITE")
        if batch and (len(batch)>=60 or len(canonical({"action":"chunk","data":batch+[item]}).encode())>1400000):
            batches.append(batch);batch=[]
        batch.append(item)
    if batch:batches.append(batch)
    for i,chunk in enumerate(batches):
        r=send("chunk",chunk)
        if r["status"]!="STAGING":raise ValueError("LOTE")
        if i==0:
            again=send("chunk",chunk)
            if again!=r:raise ValueError("REPLAY")
        if (i+1)%10==0 or i+1==len(batches):print("JURIS_MEMORY_PROGRESS",i+1,len(batches),r["groups"],flush=True)
    end=send("finish",{})
    if end.get("status") not in ("BASELINE","SEM_ALTERACAO","POSSIVEL_ALTERACAO") or end.get("groups")!=len(items) or end.get("rows")!=rows:raise ValueError("FINAL")
    replay=send("finish",{})
    if replay.get("replay") is not True or replay.get("status")!=end["status"]:raise ValueError("FINAL_REPLAY")
    observed=send("success",{})
    if observed.get("status")!=end["status"]:raise ValueError("OBSERVACAO")
    print("JURIS_MEMORY_PASS",json.dumps({**end,"manifest":manifest,"dataset_hash":probe.digest(b),"batches":len(batches)},ensure_ascii=False),flush=True)
if __name__=="__main__":
    try:run()
    except Exception as e:
        try:
            code="CAPTURAS_DIVERGENTES" if str(e)=="CAPTURAS_DIVERGENTES" else "COLETA_FALHOU" if isinstance(e,(HTTPError,URLError,TimeoutError)) else "IMPORTACAO_FALHOU"
            send("failure",{"code":code})
        except Exception:print("JURIS_FAILURE_NOT_RECORDED",flush=True)
        raise
