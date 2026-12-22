"""Diagnóstico de paridade: captura pública, sem credencial ou gravação."""
import json,hashlib
from datetime import datetime,timezone
from federal import collect,tests,URL
tests()
doc,h=collect()
chunks=[doc[i:i+1000] for i in range(0,len(doc),1000)]
print("FEDERAL_META "+json.dumps({"source":URL,"checked_at":datetime.now(timezone.utc).isoformat(),"raw_sha256":h,"text_sha256":hashlib.sha256(doc.encode("utf-8")).hexdigest(),"bytes":len(doc.encode("utf-8")),"chunks":len(chunks)},ensure_ascii=True),flush=True)
for i,c in enumerate(chunks):
    print("FEDERAL_DOC "+str(i)+" "+json.dumps(c,ensure_ascii=True),flush=True)
