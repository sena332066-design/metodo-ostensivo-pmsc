import json,hashlib
from datetime import datetime,timezone
from federal import URL,collect,tests
tests()
text,raw_hash=collect()
chunks=[text[i:i+1500] for i in range(0,len(text),1500)]
print("FEDERAL_META "+json.dumps({"source":URL,"checked_at":datetime.now(timezone.utc).isoformat(),"raw_hash":raw_hash,"text_hash":hashlib.sha256(text.encode()).hexdigest(),"bytes":len(text.encode()),"chunks":len(chunks)}),flush=True)
for i,c in enumerate(chunks):print("FEDERAL_DOC "+str(i)+" "+json.dumps(c,ensure_ascii=True),flush=True)
