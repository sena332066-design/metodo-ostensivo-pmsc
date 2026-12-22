"""Captura de baseline pública, sem credencial ou gravação no banco."""
import hashlib,json
from datetime import datetime,timezone
from probe import fetch,parse,tests,compare,snapshot,URL
tests()
raw,h=fetch(); a=parse(raw)
raw2,h2=fetch(); b=parse(raw2)
if compare(a,b)["status"]!="SEM_ALTERACAO":
    raise SystemExit("Duas capturas não coincidem; baseline suspensa")
doc=json.dumps(b,ensure_ascii=False,sort_keys=True,separators=(",",":"))
chunks=[doc[i:i+1500] for i in range(0,len(doc),1500)]
print("NEXUS_META "+json.dumps({"checked_at":datetime.now(timezone.utc).isoformat(),"source":URL,"raw_sha256":h2,"collector_sha256":hashlib.sha256(doc.encode("utf-8")).hexdigest(),"articles":len(b["articles"]),"chunks":len(chunks),"bytes":len(doc.encode("utf-8"))},ensure_ascii=True))
for i,c in enumerate(chunks):
    print("NEXUS_DOC "+str(i)+" "+json.dumps(c,ensure_ascii=True))
