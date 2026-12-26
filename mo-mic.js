/* MIC 2: evidências declaradas, não diagnóstico clínico nem domínio comprovado. */
(function(g){'use strict';
const confidence=['Nenhuma — chute','Baixa — pouca base','Média — dúvida real','Alta — pequena dúvida','Muito alta — conseguiria defender'];
const method={rec:'Recordei a regra ou conceito',apl:'Apliquei a regra ao caso',eli:'Eliminei com fundamento',duo:'Eliminei, mas hesitei entre opções',fam:'Reconheci algo estudado',log:'Usei lógica ou senso comum',int:'Segui a intuição',rnd:'Chutei aleatoriamente'};
const errors={
 novo:['Nunca estudei este ponto','Lacuna','regra','nada','Leia a teoria do microconceito e recupere a regra sem consultar.'],
 esqueci:['Estudei, mas não consegui lembrar','Lacuna','lacuna','visto','Recupere a regra de memória antes de reler; tente de novo em outro dia.'],
 parcial:['Lembrei apenas parte da regra','Lacuna','regra','redacao','Identifique exatamente o requisito que faltou e recupere a regra completa.'],
 confusao:['Confundi conceitos, regras ou institutos','Confusão entre dispositivos','confusao','mistura','Compare os dois conceitos e formule uma diferença decisiva.'],
 crenca:['Eu acreditava numa regra diferente','Falso conhecimento','regra','redacao','Contraste sua crença anterior com a fonte; explique por que ela não se aplica.'],
 aplicacao:['Sabia a teoria, mas não consegui aplicar','Lacuna','regra','outro','Resolva um novo caso, identificando fatos, regra e consequência.'],
 leitura:['Interpretei mal o enunciado ou uma assertiva','Desatenção','leitura','outro','Reformule o enunciado e localize os fatos indispensáveis antes de responder.'],
 detalhe:['Ignorei um detalhe, requisito ou exceção','Troca de termo (pegadinha)','pegadinha','redacao','Localize o detalhe decisivo e compare a regra com a exceção.'],
 hesitei:['Fiquei dividido entre alternativas','Lacuna','lacuna','familiar','Compare as alternativas em dúvida e identifique o critério de desempate.'],
 eliminacao:['Risquei ou descartei a opção correta por raciocínio errado','Lacuna','confusao','outro','Reconstrua o motivo da eliminação e verifique cada distrator.'],
 troca:['Troquei minha primeira resposta por outra','Desatenção','leitura','outro','Registre o motivo da mudança; mude apenas diante de evidência concreta.'],
 marcacao:['Marquei uma letra diferente da pretendida','Desatenção','leitura','outro','Confira a letra marcada e o texto antes de confirmar.'],
 comando:['Confundi o comando (correta, incorreta, exceto)','Desatenção','comando','outro','Identifique o comando e releia as alternativas à luz dele.'],
 pressa:['Respondi com pressa','Pressa','pressa','outro','Faça uma leitura final curta, sem impor lentidão a todas as questões.'],
 cansaco:['Cansaço ou distração contribuiu','Desatenção','leitura','outro','Reduza interrupções e ajuste a pausa se necessário; não presuma déficit de conhecimento.'],
 chute:['Não tinha base e chutei','Chute','chute','nada','Estude o microconceito e resolva uma questão nova sem consulta.'],
 outro:['Outro motivo','Lacuna',null,'outro','Registre o ponto específico e investigue com uma questão diferente.'],
 incerto:['Não consigo identificar a causa','Lacuna',null,null,'Mantenha o diagnóstico em aberto; investigue com novo item.']};
const hits={
 fundamentado:['Conseguia explicar a regra e a aplicação','Confirmação declarada; valide em questão inédita depois.'],
 eliminacao:['Conseguia justificar todas as eliminações','Confirmação declarada por eliminação; valide em questão inédita depois.'],
 parcial:['Sabia parte, mas havia uma lacuna','Complete o microconceito que faltou.'],
 hesitei:['Hesitei entre duas ou mais alternativas','Compare as opções em dúvida, identificando o critério decisivo.'],
 reconhecimento:['Reconheci a resposta, mas não a recuperaria sozinho','Tente explicar a regra de memória.'],
 inferencia:['Acertei por lógica sem conhecer bem a regra','Confira a fonte e teste a transferência para novo caso.'],
 intuicao:['Acertei por intuição','Transforme a intuição em uma regra verificável.'],
 sorte:['Acertei por sorte','Reforce o microconceito antes de novo teste.'],
 incerto:['Não sei como acertei','Mantenha a qualidade do acerto em aberto.']};
const common={conceito:'Conceitos semelhantes',regra:'Regra ou requisito',excecao:'Exceção ou condição',tempo:'Prazo, momento ou sequência',quant:'Número, fração ou percentual',palavra:'Palavra, negação ou alcance',aplicacao:'Aplicação ao caso',logica:'Relação lógica entre proposições',comando:'Comando da questão',outro:'Outro detalhe',nenhum:'Nenhum / não identifiquei'};
function details(d){let extra=/Portugu/i.test(d)?{sintaxe:'Sintaxe ou função gramatical',sentido:'Sentido e inferência do texto',coesao:'Coesão, referência ou concordância'}:/Inform.tica/i.test(d)?{tecnica:'Comando, sintaxe ou procedimento',sistema:'Função, recurso ou configuração',seguranca:'Segurança, rede ou protocolo'}:{competencia:'Autoridade ou competência',efeito:'Consequência jurídica',vigencia:'Vigência ou redação normativa'};return {...common,...extra}}
function decode(s){try{const x=JSON.parse(s);return x&&x.v===2&&Number.isInteger(x.c)&&x.c>=1&&x.c<=5&&Object.hasOwn(method,x.m)&&['p','r'].includes(x.f)&&(x.f==='r'||Object.hasOwn(errors,x.p)||Object.hasOwn(hits,x.p))?x:null}catch{return null}}
function legacy(c,m){return {conf:c>=4?2:c<=1?0:1,como:['rec','apl'].includes(m)?0:['eli','duo'].includes(m)?1:['rnd'].includes(m)?3:2}}
function classify(ok,c,m,p,s,d,alts,cmd){
 if(!Number.isInteger(c)||c<1||c>5||!Object.hasOwn(method,m)||!Object.hasOwn(ok?hits:errors,p))throw Error('Diagnóstico incompleto');
 const strong=ok&&c>=4&&['rec','apl','eli'].includes(m)&&['fundamentado','eliminacao'].includes(p)&&!s&&(!d||d==='nenhum')&&!alts&&cmd!==false;
 if(ok)return {diag:strong?'Domínio':'Acerto frágil',label:strong?'Acerto fundamentado declarado':hits[p][0],action:strong?'Confirme em questão inédita, em outro dia.':hits[p][1],cause:null,why:null,hit:strong?'todas':p==='sorte'?'nao':'algumas',strong};
 let x=errors[p];return {diag:x[1],label:x[0],action:x[4],cause:x[2],why:x[3],hit:null,strong:false}
}
function encode(x){const s=JSON.stringify(x);if(s.length>500)throw Error('Registro cognitivo excedeu limite');return s}
function label(a){let x=decode(a.belief);if(x&&x.f==='p'&&!Object.hasOwn(a.ok?hits:errors,x.p))x=null;if(!x)return a.diag==='Domínio'?'Domínio declarado (legado)':a.diag||'Não aferido';if(x.f==='r')return a.ok?'Recuperação imediata':'Erro no contra-ataque';return classify(a.ok,x.c,x.m,x.p,x.s,x.d,x.a,x.cmd).label}
function action(a){const x=decode(a.belief);if(!x||x.f==='r'||!Object.hasOwn(a.ok?hits:errors,x.p))return null;return classify(a.ok,x.c,x.m,x.p,x.s,x.d,x.a,x.cmd).action}
function aggregate(rows){const levels=Array.from({length:5},()=>({n:0,a:0})),causes={},hitsMap={},r={n:0,a:0},delayed={d1:0,a1:0,d3:0,a3:0};let prior=new Map(),n=0;
 for(const a of [...rows].sort((x,y)=>String(x.created_at).localeCompare(String(y.created_at)))){const x=decode(a.belief);if(!x)continue;if(x.f==='r'||a.retest){r.n++;r.a+=+a.ok;continue}n++;levels[x.c-1].n++;levels[x.c-1].a+=+a.ok;const dst=a.ok?hitsMap:causes,k=label(a);dst[k]=(dst[k]||0)+1;
 if(a.tag){const k=a.subject+'|'+a.tag,old=prior.get(k),dt=Date.parse(a.created_at);if(old&&old.id!==a.question_id&&old.block!==a.block_id&&Number.isFinite(dt)){let gap=(dt-old.t)/864e5;if(gap>=3){delayed.d3++;delayed.a3+=+a.ok}else if(gap>=1){delayed.d1++;delayed.a1+=+a.ok}}prior.set(k,{id:a.question_id,block:a.block_id,t:dt})}}
 return {n,levels,causes,hits:hitsMap,r,delayed}}
const prompts={"novo":"Qual conceito era novo para você?","esqueci":"Qual regra você já havia estudado, mas não conseguiu recuperar?","parcial":"Qual parte da regra você lembrava e qual faltou?","confusao":"Quais dois conceitos ou dispositivos você confundiu?","crenca":"Que regra você acreditava ser verdadeira antes de corrigir?","aplicacao":"Em qual etapa da aplicação da regra ao caso você travou?","leitura":"Qual trecho você interpretou de outra forma?","detalhe":"Qual palavra, requisito, limite ou exceção passou despercebido?","hesitei":"O que impediu você de decidir entre as alternativas?","eliminacao":"Por que descartou a alternativa que considerou menos provável?","troca":"Que informação fez você mudar a primeira resposta?","marcacao":"Qual resposta você pretendia marcar?","comando":"Qual comando você entendeu antes de responder?","pressa":"Em qual etapa você deixou de conferir a resposta?","cansaco":"O que interferiu na sua atenção durante a resolução?","chute":"Qual parte do assunto faltou para fundamentar a escolha?","outro":"Qual foi o motivo específico?","incerto":"O que ainda não consegue explicar?","fundamentado":"Qual regra foi decisiva para o seu acerto?","reconhecimento":"O que reconheceu, mas não conseguiria explicar sem consultar?","inferencia":"Qual inferência utilizou sem ter certeza da regra?","intuicao":"Que sinal fez você escolher a alternativa?","sorte":"Entre quais alternativas você hesitou, se houve alguma dúvida?"};
g.MO_MIC={confidence,method,errors,hits,details,decode,encode,legacy,classify,label,action,aggregate,prompt:(k)=>prompts[k]||'Qual foi o ponto decisivo ou sua dúvida?'};
})(typeof window==='undefined'?globalThis:window);
