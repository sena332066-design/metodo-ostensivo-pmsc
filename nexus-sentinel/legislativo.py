"""Radar preventivo: fontes oficiais, sem confundir tramitação com vigência."""
import json,re,unicodedata,hashlib
from datetime import datetime,timezone,timedelta,date
from html.parser import HTMLParser
from transport import bounded_fetch, classify
from urllib.request import Request,urlopen
from urllib.parse import urlencode,urlsplit
API="https://dadosabertos.camara.leg.br/api/v2/proposicoes"
CONGRESSO="https://www.congressonacional.leg.br/propostas-legislativas/vetos/-/veto/detalhe/17929"
FICHA="https://www.camara.leg.br/proposicoesWeb/fichadetramitacao?idProposicao="
SENDA="https://pemauuutnwqepxmdxrge.supabase.co/functions/v1/nexus-legislativo"
def norm(s):
    return re.sub(r"\s+"," ","".join(c for c in unicodedata.normalize("NFD",str(s)) if unicodedata.category(c)!="Mn")).strip().lower()
class Text(HTMLParser):
    def __init__(self):super().__init__(convert_charrefs=True);self.parts=[];self.skip=0
    def handle_starttag(self,t,a):
        if t in ("script","style"):self.skip+=1
    def handle_endtag(self,t):
        if t in ("script","style"):self.skip=max(0,self.skip-1)
    def handle_data(self,d):
        if not self.skip:self.parts.append(d)
@bounded_fetch
def fetch(url,kind):
    with urlopen(Request(url,headers={"User-Agent":"NexusRadar/1.0 (monitoramento legislativo)","Accept":kind}),timeout=20) as r:
        if r.status!=200 or urlsplit(r.geturl()).scheme!="https" or urlsplit(r.geturl()).hostname!=urlsplit(url).hostname:raise ValueError("fonte")
        raw=r.read(4000001)
        if len(raw)>4000000:raise ValueError("tamanho")
        if kind=="application/json":
            if r.headers.get_content_type()!="application/json":raise ValueError("tipo")
            return json.loads(raw)
        if r.headers.get_content_type()!="text/html":raise ValueError("tipo")
        return raw.decode(r.headers.get_content_charset() or "utf-8",errors="strict")
def event(key,materia,etapa,d,titulo,resumo,fonte,ids=None):
    date.fromisoformat(d)
    return dict(chave=key,materia=materia,etapa=etapa,data_evento=d,titulo=titulo[:250],resumo=resumo[:1500],fonte=fonte,ids=ids or ["#002","#011"])
def congress_events(raw):
    p=Text();p.feed(raw);t=norm(" ".join(p.parts))
    if not re.search(r"vet(?:o)?\s*(?:n[.º°o]*\s*)?1\s*/\s*2026",t) or not re.search(r"1[.]?469\s*(?:/\s*2020|,?\s*de\s*2020)",t):raise ValueError("identidade")
    out=[]
    if "17 de dezembro 2026" in t and "veto rejeitado na camara dos deputados e no senado federal" in t:
        out.append({"chave":"vet-1-2026:rejeitado:2026-12-17","materia":"PL 1469/2020 · VET 1/2026","etapa":"VETO_REJEITADO","data_evento":"2026-12-17","titulo":"Idade máxima de ingresso nas PMs e CBMs: veto derrubado","resumo":"Congresso rejeitou o veto total. Texto prevê 35 anos para oficiais e praças e 40 para oficiais médicos, de saúde ou de outras especializações, aferidos na publicação do edital. Ainda exige promulgação e publicação; não implica alteração automática do edital PMSC.","fonte":"https://www.congressonacional.leg.br/propostas-legislativas/vetos/-/veto/detalhe/17929","ids":["#002","#011"]})
    if "21/12/2026" in t and "mpcn 129/2026" in t and "para promulgacao" in t:
        out.append({"chave":"vet-1-2026:promulgacao:2026-12-21","materia":"PL 1469/2020 · VET 1/2026","etapa":"ENCAMINHADO_PROMULGACAO","data_evento":"2026-12-21","titulo":"PL da idade máxima encaminhado para promulgação","resumo":"Mensagem do Congresso Nacional nº 129/2026 encaminhou o autógrafo à Presidência em 21/12. Publicação e vigência ainda não confirmadas nesta verificação.","fonte":"https://www.congressonacional.leg.br/propostas-legislativas/vetos/-/veto/detalhe/17929","ids":["#002","#011"]})
    if not out:raise ValueError("marcadores")
    return out
def relevant(s):
    t=norm(s)
    return bool(re.search(r"polici(?:a|as|al|ais)\s+militar(?:es)?|corpos? de bombeiros? militar(?:es)?|14[.]?751",t))
def detail(pid):
    d=fetch(API+"/"+str(pid),"application/json").get("dados")
    if not isinstance(d,dict) or d.get("id")!=pid:raise ValueError("identidade")
    return d
def proposal(d):
    pid=d["id"];m=f'{d["siglaTipo"]} {d["numero"]}/{d["ano"]}';e=d["ementa"];day=d["dataApresentacao"][:10]
    return event(f"camara:{pid}:proposta",m,"PROPOSTA",day,m+" — proposta relevante",e+" · Proposição; não é lei vigente.",FICHA+str(pid))
def progress(d):
    pid=d["id"];m=f'{d["siglaTipo"]} {d["numero"]}/{d["ano"]}';s=d.get("statusProposicao")
    if not isinstance(s,dict) or not s.get("dataHora"):raise ValueError("status")
    day=s["dataHora"][:10];desc=str(s.get("descricaoTramitacao") or "")+" "+str(s.get("descricaoSituacao") or "");txt=norm(desc)
    if not txt.strip():raise ValueError("status")
    etapa="PUBLICACAO_A_CONFERIR" if re.search(r"transformad[ao] em norma|promulgad[ao]|publicad[ao] como lei",txt) else "TRAMITACAO"
    # A atualização administrativa nunca se torna confirmação de vigência.
    h=hashlib.sha256((day+"|"+txt).encode()).hexdigest()[:24]
    return event(f"camara:{pid}:status:{h}",m,etapa,day,m+" — andamento informado pela Câmara",desc.strip()+" · Conferir a fonte e eventual publicação no DOU; vigência não certificada.",FICHA+str(pid))
def discover():
    start=(datetime.now(timezone.utc).date()-timedelta(days=14)).isoformat()
    rows={}
    for kw in ("polícia militar","corpo de bombeiros militar","14.751"):
        for page in range(1,5):
            url=API+"?"+urlencode(dict(siglaTipo="PL,PLP,PEC",keywords=kw,dataApresentacaoInicio=start,itens=100,pagina=page))
            data=fetch(url,"application/json")
            if not isinstance(data.get("dados"),list) or not isinstance(data.get("links"),list):raise ValueError("lista")
            for x in data["dados"]:
                if relevant(x.get("ementa","")) and isinstance(x.get("id"),int):rows[x["id"]]=x
            if not any(l.get("rel")=="next" for l in data["links"]):break
        else:raise ValueError("paginacao incompleta")
    if len(rows)>30:raise ValueError("limite da descoberta")
    events=[]
    for pid in sorted(rows):
        d=detail(pid)
        if not relevant(d.get("ementa","")):continue
        events.extend([proposal(d),progress(d)])
    return events
def run(request,token):
    successful=True
    sources=[("congresso-vet-1-2026",lambda:congress_events(fetch(CONGRESSO,"text/html"))),
             ("camara-pl-1469-2020",lambda:[progress(detail(2242794))]),
             ("camara-propostas",discover)]
    for source,fn in sources:
        try:
            events=fn();body=dict(fonte=source,estado="OK",eventos=events,detalhe=f"{len(events)} eventos analisados; não equivale a vigência.")
        except Exception as e:
            body=dict(fonte=source,estado="FALHA",eventos=[],detalhe="Coleta não validada: "+classify(e))
        if body["estado"]!="OK":successful=False
        try:
            r=request(SENDA,{"Content-Type":"application/json","x-nexus-oidc":token()},json.dumps(body,ensure_ascii=False).encode())
            if r.get("estado")!=body["estado"]:raise ValueError("ingestao")
            print("RADAR_LEGISLATIVO",source,body["estado"],r.get("novos"),flush=True)
        except Exception as e:
            successful=False
            print("RADAR_INGEST_FAILURE",source,type(e).__name__,flush=True)
    return successful
