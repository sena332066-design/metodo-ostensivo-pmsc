"""Falhas de transporte: uma nova tentativa limitada; nunca relaxar validação."""
import errno,functools,socket,time
from urllib.error import HTTPError,URLError

def classify(exc):
    if isinstance(exc,HTTPError):
        return "HTTP_"+str(exc.code)
    cause=exc.reason if isinstance(exc,URLError) else exc
    if isinstance(cause,TimeoutError):return "TIMEOUT"
    if isinstance(cause,socket.gaierror):
        return "DNS_TEMPORARIO" if cause.errno==socket.EAI_AGAIN else "DNS_FALHA"
    if isinstance(cause,ConnectionResetError):return "CONEXAO_RESET"
    if isinstance(cause,ConnectionRefusedError):return "CONEXAO_RECUSADA"
    if isinstance(cause,OSError) and cause.errno in (errno.ECONNRESET,errno.ETIMEDOUT):return "CONEXAO_TRANSITORIA"
    return "TRANSPORTE_NAO_CLASSIFICADO" if isinstance(exc,URLError) else "VALIDACAO_"+type(exc).__name__

def transient(exc):
    if isinstance(exc,HTTPError):
        # Não insistir em bloqueios, limitação de frequência, nem ignorar Retry-After.
        return exc.code in (502,503,504) and not (exc.headers and exc.headers.get("Retry-After"))
    return classify(exc) in ("TIMEOUT","DNS_TEMPORARIO","CONEXAO_RESET","CONEXAO_TRANSITORIA")

def bounded_fetch(fn):
    @functools.wraps(fn)
    def wrapped(*args,**kwargs):
        try:return fn(*args,**kwargs)
        except Exception as e:
            if not transient(e):raise
            print("NEXUS_RETRY_TRANSPORTE",fn.__module__,classify(e),flush=True)
            time.sleep(3)
            return fn(*args,**kwargs)
    return wrapped
