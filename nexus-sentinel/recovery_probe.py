"""Sondagem de recuperação: 12 fontes existentes, sem OIDC, sem banco."""
import json,hashlib,time
from concurrent.futures import ThreadPoolExecutor
import probe,institutional,legislativo
from transport import classify
def estatuto():
    raw,_=probe.fetch();a=probe.parse(raw)
    raw,_=probe.fetch();b=probe.parse(raw)
    if probe.compare(a,b)["status"]!="SEM_ALTERACAO":raise ValueError("CAPTURAS_DIVERGENTES")
    return {"sha":probe.snapshot(b),"artigos":len(b["articles"])}
def other(c):
    d,_,n=institutional.collect(c)
    return {"sha":hashlib.sha256(d.encode()).hexdigest(),"artigos":n}
def check(item):
    code,fn=item
    try:r={"cod":code,"status":"VALIDADA",**fn()}
    except Exception as e:r={"cod":code,"status":"FALHA","diagnostico":classify(e)}
    print("RECOVERY_SOURCE "+json.dumps(r,ensure_ascii=False),flush=True)
    return r
def radar(f):
    return {"eventos":len(f())}
def main():
    items=[("LI-01",estatuto)]+[(c,lambda c=c:other(c)) for c in institutional.SPECS]
    rad=[("congresso-vet-1-2026",lambda:radar(lambda:legislativo.congress_events(legislativo.fetch(legislativo.CONGRESSO,"text/html")))),("camara-pl-1469-2020",lambda:radar(lambda:[legislativo.progress(legislativo.detail(2242794))])),("camara-propostas",lambda:radar(legislativo.discover))]
    # Dois trabalhadores, no máximo, como no comando oficial; sem repetir a bateria completa.
    with ThreadPoolExecutor(max_workers=2) as p:
        results=list(p.map(check,items+rad))
    valid=sum(x["status"]=="VALIDADA" for x in results)
    print("RECOVERY_SUMMARY",json.dumps({"validated":valid,"total":len(results),"failed":len(results)-valid}),flush=True)
    if valid!=len(results):raise SystemExit("Recuperação não integral; preserve estados de falha.")
if __name__=="__main__":main()
