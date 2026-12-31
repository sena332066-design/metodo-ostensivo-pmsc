"""R82: snapshots por fonte e diferenças conservadoras, sem banco ou alertas reais."""
import json,re,hashlib
from datetime import datetime
from pathlib import Path
def canon(x):return json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(",",":"))
def digest(x):return hashlib.sha256(canon(x).encode()).hexdigest()
def stj(txt,expected=649):
    if not re.search(r"Súmulas do STJ|Súmulas em PDF",txt,re.I):raise ValueError("IDENTIDADE_STJ")
    matches=list(re.finditer(r"(?i)\bSúmula\s*(\d{1,4})(?!\d)\s*(CANCELADA)?\s*(?=DIREITO\s)",txt))
    keys=[int(m.group(1)) for m in matches]
    if keys!=list(range(1,expected+1)):raise ValueError("SEQUENCIA_STJ:"+str(len(keys)))
    records={}
    for i,m in enumerate(matches):
        end=matches[i+1].start() if i+1<len(matches) else len(txt)
        content=txt[m.end():end].strip()
        if i+1==len(matches):
            content=re.split(r"(?im)^(?:Acessibilidade|Voltar ao topo|Secretaria de Jurisprudência|Superior Tribunal de Justiça|Consulta realizada|Página inicial|Última atualização|Todos os direitos reservados)\s*$",content,maxsplit=1)[0]
        if i+1==len(matches):content=re.split(r"(?i)\bVersão\s+\d+\.\d+\.\d+\s*\|",content,maxsplit=1)[0]
        lines=content.splitlines()
        explicit=bool(m.group(2)) or bool(lines and lines[0].strip().upper()=="CANCELADA")
        if lines and lines[0].strip().upper()=="CANCELADA":content="\n".join(lines[1:])
        content=re.sub(r"\s+"," ",content).strip()
        if len(content)<40 or not re.search(r"DIREITO\s+[A-ZÁÉÍÓÚÇÃÕ]",content) or not re.search(r"\b(?:DJ|DJe|DJEN|REPDJ)\b",content):raise ValueError("REGISTRO_STJ_INCOMPLETO:"+str(keys[i]))
        records[str(keys[i])]={"status":"CANCELADA_EXPLICITA" if explicit else "SEM_MARCA_CANCELAMENTO","text":content}
    return records
def ce_records(txt):
    main,adct=re.split(r"(?im)^ATO DAS DISPOSIÇÕES CONSTITUCIONAIS TRANSITÓRIAS\s*$",txt,maxsplit=1)
    matches=list(re.finditer(r"(?im)^(?:\[TACHADO\])?Art\.\s*(\d{1,3})(?:\s*[-–]\s*([A-Z]))?(?=[º°.\s])",main))
    if not matches:raise ValueError("CE_ARTIGOS")
    groups={"META":{"text":main[:matches[0].start()]},"ADCT":{"text":adct},"DOCUMENTO_INTEGRAL":{"text":txt}}
    for i,x in enumerate(matches):
        key="ART:"+x[1]+(("-"+x[2].upper()) if x[2] else "")
        groups.setdefault(key,{"versions":[]})["versions"].append(main[x.start():matches[i+1].start() if i+1<len(matches) else len(main)])
    return groups
def bopm(txt):
    rows={}
    for x in re.finditer(r"\b(BOPM|BEPM)\s*/\s*(\d{4})\s*/\s*(\d{1,4})\s*,\s*de\s*(\d{2}/\d{2}/\d{4})",txt,re.I):
        key=f"{x[1].upper()}/{x[2]}/{int(x[3]):04d}"
        dt=datetime.strptime(x[4],"%d/%m/%Y").date()
        value={"date":dt.isoformat()}
        if dt.year!=int(x[2]) or key in rows and rows[key]!=value:raise ValueError("BOPM_DIVERGENTE")
        rows[key]=value
    if not 5<=len(rows)<=50:raise ValueError("BOPM_JANELA_INVALIDA")
    return rows
def stj_latest(txt):
    keys=[int(x[1]) for x in re.finditer(r"(?i)\bSúmula\s*(\d{1,4})(?!\d)\s*(?:CANCELADA)?\s*(?=DIREITO\s)",txt)]
    if len(keys)<3 or keys!=sorted(set(keys),reverse=True) or keys[0]<676:raise ValueError("STJ_INDICE_RECENTE_INVALIDO")
    return keys[0]
def lcp(txt):
    if not re.search(r"DECRETO-LEI\s+N[º°o.]?\s*3\.?688",txt[:1800],re.I) or "contravenções penais" not in txt[:2500].casefold():raise ValueError("IDENTIDADE_LCP")
    if len(txt)<12000:raise ValueError("LCP_TRUNCADA")
    matches=list(re.finditer(r"(?im)^Art\.\s*(\d{1,3})(?:\s*[-–]\s*([A-Z]))?(?=[º°.\s])",txt.replace("[TACHADO]","").replace("[/TACHADO]","")))
    nums={int(m.group(1)) for m in matches}
    if not {1,2,3,21,42,72}.issubset(nums) or len(nums)<65:raise ValueError("LCP_ARTIGOS_AUSENTES")
    return {"documento":{"text":txt}}
def snapshot(source,records):
    if not records or not isinstance(records,dict):raise ValueError("SNAPSHOT_VAZIO")
    return {"source":source,"records":records,"hash":digest(records),"count":len(records)}
def compare(old,new,history=()):
    if old["source"]!=new["source"]:raise ValueError("FONTE_DIVERGENTE")
    for s in (old,new):
        if s["hash"]!=digest(s["records"]) or s["count"]!=len(s["records"]):raise ValueError("INTEGRIDADE")
    a,b=old["records"],new["records"]
    result=[]
    for k in sorted(a.keys()|b.keys()):
        if old["source"]=="N82-BOPM":
            if k not in b:continue
            if k not in a and any(s["source"]==old["source"] and s["hash"]==digest(s["records"]) and s["count"]==len(s["records"]) and s["records"].get(k)==b[k] for s in history):continue
        if a.get(k)==b.get(k):continue
        kind="NOVO_REGISTRO" if k not in a else "AUSENTE_NA_CAPTURA_REVISAR" if k not in b else "CANCELAMENTO_INDICADO_REVISAR" if a[k].get("status")!="CANCELADA_EXPLICITA" and b[k].get("status")=="CANCELADA_EXPLICITA" else "CONTEUDO_ALTERADO_REVISAR"
        result.append({"key":k,"kind":kind,"old_hash":digest(a[k]) if k in a else None,"new_hash":digest(b[k]) if k in b else None})
    return result
def tests():
    def fixture(n,status=""):
        return f"Súmula {n} {status}\nDIREITO PENAL - Exemplo técnico fictício, julgado em 01/01/2000, DJ 02/01/2000.\n"
    txt="Súmulas do STJ\n"+fixture(1)+fixture(2,"CANCELADA")
    rows=stj(txt,2);assert rows["2"]["status"]=="CANCELADA_EXPLICITA";assert rows["1"]["status"]=="SEM_MARCA_CANCELAMENTO"
    old=snapshot("STJ",rows);assert compare(old,old)==[]
    assert compare(old,snapshot("STJ",{"1":rows["1"]}))[0]["kind"]=="AUSENTE_NA_CAPTURA_REVISAR"
    assert compare(old,snapshot("STJ",{**rows,"1":{**rows["1"],"status":"CANCELADA_EXPLICITA"}}))[0]["kind"]=="CANCELAMENTO_INDICADO_REVISAR"
    assert compare(old,snapshot("STJ",{**rows,"3":rows["1"]}))[0]["kind"]=="NOVO_REGISTRO"
    assert compare(old,snapshot("STJ",{**rows,"1":{**rows["1"],"text":"mudança"}}))[0]["kind"]=="CONTEUDO_ALTERADO_REVISAR"
    for bad in ("Súmulas do STJ\n"+fixture(1),txt+fixture(2),txt.replace("DIREITO PENAL",""),txt.replace("DJ 02/01/2000","")):
        try:stj(bad,2)
        except ValueError:pass
        else:raise AssertionError("captura inválida")
    for bad in ({**old,"hash":"0"*64},{**old,"source":"OUTRO"}):
        try:compare(old,bad)
        except ValueError:pass
        else:raise AssertionError("integridade inválida")
    inline="Súmulas do STJ "+fixture(1).replace("\n"," ")+fixture(2,"CANCELADA").replace("\n"," ")
    assert stj(inline,2)==rows
    assert stj_latest("Súmula 676 DIREITO PENAL - a Súmula 675 DIREITO CIVIL - b Súmula 674 DIREITO ADMINISTRATIVO - c")==676
    for invalid in ("Súmula 649 DIREITO PENAL - a","Súmula 676 DIREITO PENAL - a Súmula 674 DIREITO CIVIL - b Súmula 675 DIREITO PENAL - c"):
        try:stj_latest(invalid)
        except ValueError:pass
        else:raise AssertionError("índice antigo ou ordem inválida")
    c=ce_records("Constituição fictícia\nArt. 1º A\n[TACHADO]Art. 1º B[/TACHADO]\nArt. 2º C\nATO DAS DISPOSIÇÕES CONSTITUCIONAIS TRANSITÓRIAS\nTransição")
    assert len(c["ART:1"]["versions"])==2 and c["ART:2"]["versions"][0].startswith("Art. 2") and "Transição" in c["ADCT"]["text"]
    x="\n".join(f"BOPM/2026/{i:04d}, de 01/01/2026" for i in range(1,6))
    a=snapshot("N82-BOPM",bopm(x));b=snapshot("N82-BOPM",bopm(x.replace("0001","0006")))
    assert len(compare(a,b))==1 and compare(a,b)[0]["key"]=="BOPM/2026/0006"
    assert compare(b,a,[a])==[]
    print("INTEGRAL_MEMORY_PASS 20",flush=True)
