/* Candidata isolada. Não lê conta, não chama API, não persiste foto nem nota. */
(function(){
'use strict';let release=()=>{};
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const button=(text,cls)=>{const b=make('button',cls,text);b.type='button';return b};

/* Integrated candidate: same origin; host supplies short-lived session in memory. No real image upload. */
function nativePanel(form,history,evolution){
 const panel=make('section','pn-native');panel.append(make('h3',null,'Ensaio integrado'),make('p','pn-small','Somente amostra sintética. Não é OCR nem correção oficial. Nenhuma foto pessoal será enviada.'));
 const activate=button('Conectar sessão de ensaio'),state=make('p','pn-native-status','Sessão ainda não conectada.');state.setAttribute('role','status');
 const privacy=make('details','pn-detail');privacy.append(make('summary',null,'Privacidade do ensaio'),make('p','pn-small','A amostra sintética é removida após processamento. O relatório pode ser consultado ou excluído; registros mínimos de franquia e antiduplicidade permanecem. Nenhuma autorização para uso comercial ou dados reais.'));
 const work=make('div');work.hidden=true;const themeLabel=make('label',null,'Amostra de teste');themeLabel.htmlFor='pn-sample';const theme=make('select');theme.id='pn-sample';for(let i=1;i<=5;i++){const o=make('option',null,'Amostra '+i);o.value='SIMULAÇÃO '+i;theme.append(o)}
 const prepare=button('Carregar transcrição sintética','pn-primary'),review=make('div','pn-review');review.hidden=true;
 const reportBox=make('div','pn-report');reportBox.hidden=true;
 work.append(themeLabel,theme,prepare,review,reportBox);panel.append(activate,state,privacy,work);form.append(panel);
 const nativeHistory=make('div','pn-native-history'),nativeEvolution=make('div','pn-native-evolution');history.append(nativeHistory);evolution.append(nativeEvolution);
 let generation=0,session=null,pending=null,busy=false,abort=null,quota=null;
 function reset(){generation++;if(abort)abort.abort();abort=null;session=null;pending=null;busy=false;quota=null;work.hidden=true;review.hidden=reportBox.hidden=true;review.replaceChildren();reportBox.replaceChildren();nativeHistory.replaceChildren();nativeEvolution.replaceChildren();activate.disabled=false;prepare.disabled=false;theme.disabled=false;state.textContent='Sessão ainda não conectada.'}
 async function api(path,method='GET',data){
  if(!session)throw Error('AUTH_REQUIRED');
  if(!/^\/v1\/(?:native\/(?:session|prepare)|corrections|history(?:\/[0-9a-f-]{36})?)$/i.test(path))throw Error('INVALID_ENDPOINT');
  const response=await fetch(path,{method,credentials:'same-origin',cache:'no-store',redirect:'error',signal:abort.signal,headers:{Authorization:'Bearer '+session,...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});
  const v=await response.json();if(!response.ok)throw Error(v.error||'REQUEST_FAILED');if(v.simulation!==true)throw Error('INVALID_RESPONSE');return v;
 }
 const errors={AUTH_REQUIRED:'Sessão indisponível ou expirada. Reconecte.',WEEKLY_LIMIT:'Limite semanal atingido: 3 correções.',PROVIDER_DISABLED:'Ensaio desativado no servidor.',ALREADY_INFLIGHT:'Há uma execução em andamento.',CONFIRMATION_INVALID:'Confirmação inválida. Carregue novamente.',CONFIRMATION_REQUIRED:'Confirmação ausente ou expirada. Carregue novamente.'};
 function errorText(e){return errors[e.message]||'Não foi possível concluir o ensaio. Reconecte ou tente novamente.'}
 function quotaText(q){return q.role==='admin'?'Administrador · sem limite pedagógico':String(q.remaining)+' de 3 correções disponíveis nesta semana';}
 function drawReport(r,box){
  box.replaceChildren();box.hidden=false;
  box.append(make('p','pn-kicker','RESULTADO SIMULADO · NÃO OFICIAL'),make('h3','pn-score',r.display+' / 20'),make('p','pn-small',r.warning));
  const metrics=make('div','pn-metrics');for(const [k,v] of [['NC',r.nc],['Erros',r.ne],['Linhas',r.tl],['Desconto por linhas',r.missingLinePenalty]]){const c=make('div');c.append(make('strong',null,String(v)),make('span','pn-small',k));metrics.append(c)}box.append(metrics);
  const source=make('p','pn-small','Rubrica: PMSC/AOCP · edital consolidado 03/12/2026 · '+r.rubricId);box.append(source);
  const d=make('details','pn-detail');d.append(make('summary',null,'Critérios de conteúdo'));for(const c of r.criteria){const names={tema:'Tema e argumentação',coesao:'Coesão',coerencia:'Coerência',estrutura:'Estrutura'};d.append(make('p',null,(names[c.id]||c.id)+': '+c.feedback))}box.append(d);
  const e=make('details','pn-detail');e.open=true;e.append(make('summary',null,'Evidências linguísticas ('+r.errors.length+')'));
  for(const x of r.errors){const p=make('p');p.append(make('strong',null,'Linha '+x.line+' · '+x.category+' — '),make('mark','pn-error',x.quote),document.createTextNode(' · '+x.reason));e.append(p)}box.append(e);
 }
 async function refresh(g){
  const q=await api('/v1/native/session'),h=await api('/v1/history');if(g!==generation)return;
  quota=q.quota;state.textContent=quotaText(quota);nativeHistory.replaceChildren();nativeEvolution.replaceChildren();
  const title=make('h3',null,'Resultados do ensaio');nativeHistory.append(title);
  if(!h.items.length)nativeHistory.append(make('p','pn-small','Nenhum resultado sintético registrado.'));
  for(const item of h.items){const detail=make('details','pn-detail'),body=make('div');detail.append(make('summary',null,'Resultado simulado · '+item.report.display+' / 20'),body);drawReport(item.report,body);
   const erase=button('Excluir conteúdo deste relatório'),ask=make('div');ask.hidden=true;const yes=button('Confirmar exclusão'),no=button('Cancelar exclusão');ask.append(make('p','pn-small','O conteúdo será removido do histórico. A franquia já usada não será devolvida.'),yes,no);
   erase.onclick=()=>{ask.hidden=false;erase.disabled=true};no.onclick=()=>{ask.hidden=true;erase.disabled=false};yes.onclick=async()=>{yes.disabled=true;try{await api('/v1/history/'+item.job_id,'DELETE');if(g===generation){reportBox.replaceChildren();reportBox.hidden=true;await refresh(g)}}catch(e){if(g===generation){state.textContent=errorText(e);yes.disabled=false}}};
   detail.append(erase,ask);nativeHistory.append(detail);
  }
  nativeEvolution.append(make('h3',null,'Evolução simulada'),make('p','pn-small',h.evolution.sample+' resultado(s) comparáveis. Não representa progresso real.'));
  for(const [i,v] of h.evolution.values.entries()){const row=make('div','pn-evolution-row'),bar=make('progress');bar.max=20;bar.value=v;bar.setAttribute('aria-label','Resultado '+(i+1));row.append(make('span',null,'#'+(i+1)),bar,make('strong',null,v.toFixed(2)));nativeEvolution.append(row)}
  if(h.evolution.delta!==null)nativeEvolution.append(make('p','pn-small','Variação: '+h.evolution.delta.toFixed(2)+' pontos.'));
 }
 activate.onclick=async()=>{reset();const g=generation;activate.disabled=true;try{
  if(typeof window.MO_PN_SESSION!=='function')throw Error('AUTH_REQUIRED');
  const t=await window.MO_PN_SESSION();if(g!==generation)return;if(typeof t!=='string'||!t||t.length>4096)throw Error('AUTH_REQUIRED');
  session=t;abort=new AbortController();await refresh(g);if(g===generation)work.hidden=false;
 }catch(e){if(g===generation){reset();state.textContent=errorText(e)}}finally{if(g===generation)activate.disabled=false}};
 theme.onchange=()=>{pending=null;review.replaceChildren();review.hidden=true};
 prepare.onclick=async()=>{if(busy)return;const g=generation;busy=true;prepare.disabled=theme.disabled=true;pending=null;review.hidden=true;reportBox.hidden=true;reportBox.replaceChildren();state.textContent='Carregando transcrição de teste…';try{
   const key=crypto.randomUUID(),selected=theme.value,p=await api('/v1/native/prepare','POST',{requestKey:key,theme:selected});if(g!==generation)return;
   pending={requestKey:key,theme:selected,expiry:p.expiry,proof:p.proof};review.replaceChildren();review.hidden=false;
   review.append(make('h3',null,'Conferir transcrição'),make('p','pn-small',p.notice+' Imagem de teste sem texto manuscrito; confira as linhas fornecidas.'));
   const img=make('img','pn-synthetic');img.alt='Amostra visual sintética sem texto manuscrito';if(typeof p.imageBase64==='string'&&/^[A-Za-z0-9+/=]+$/.test(p.imageBase64))img.src='data:image/png;base64,'+p.imageBase64;review.append(img);
   const lines=make('ol','pn-lines');for(const l of p.lines)lines.append(make('li',null,l.text));review.append(lines);
   const check=make('input');check.type='checkbox';check.id='pn-confirm';const label=make('label','pn-check');label.append(check,make('span',null,'Conferi a transcrição sintética e autorizo a simulação.'));
   const run=button('Confirmar e simular correção','pn-primary');run.disabled=true;check.onchange=()=>{run.disabled=!check.checked||busy};review.append(label,run);
   run.onclick=async()=>{if(!pending||!check.checked||busy)return;busy=true;run.disabled=prepare.disabled=theme.disabled=true;state.textContent='Aguardando resposta do servidor…';try{
    const result=await api('/v1/corrections','POST',{...pending,confirmed:true});if(g!==generation)return;
    pending=null;review.replaceChildren();review.hidden=true;await refresh(g);if(g!==generation)return;
    if(result.report)drawReport(result.report,reportBox);else{reportBox.replaceChildren(make('p',null,'Solicitação já registrada. Consulte o histórico.'));reportBox.hidden=false}
   }catch(e){if(g===generation){state.textContent=errorText(e);run.disabled=false}}finally{if(g===generation){busy=false;prepare.disabled=theme.disabled=false}}};
   state.textContent=quotaText(quota)+' · confirmação pendente';
 }catch(e){if(g===generation)state.textContent=errorText(e)}finally{if(g===generation){busy=false;prepare.disabled=theme.disabled=false}}};
 return reset;
}

function mount(root){
 release();
 const section=make('section');section.id='pn-root';section.setAttribute('aria-label','Professor Nexus');
 const head=make('div','pn-head'),title=make('div');title.append(make('strong',null,'Professor Nexus'),make('span','pn-small','Correção de redações · candidata sem IA'));
 const toggle=button('Abrir professor');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','pn-shell');head.append(title,toggle);
 const shell=make('div','pn-shell');shell.id='pn-shell';shell.hidden=true;section.append(head,shell);root.append(section);
 let url=null,token=0,ready=false;
 const clear=(resetInput=true)=>{token++;if(url)URL.revokeObjectURL(url);url=null;ready=false;if(resetInput)photo.value='';preview.removeAttribute('src');preview.hidden=true;prepare.disabled=true;remove.disabled=true;msg.textContent='A fotografia permanece neste dispositivo. Nenhuma franquia será consumida.'};
 const hero=make('div','pn-hero'),art=make('div','pn-art'),poster=make('img');poster.src='professor-nexus/assets/poster.jpg';poster.alt='Quadro real do vídeo oficial do Professor Nexus';poster.width=960;poster.height=720;art.append(poster);
 const video=make('video');video.hidden=true;video.muted=true;video.playsInline=true;video.preload='none';video.poster=poster.src;video.setAttribute('aria-label','Vídeo oficial do Professor Nexus');art.append(video);
 const motion=button('Reproduzir apresentação','pn-motion');motion.setAttribute('aria-pressed','false');const motionStatus=make('span','pn-small');motionStatus.setAttribute('role','status');let videoToken=0;
 function stopVideo(){videoToken++;video.pause();video.removeAttribute('src');video.load();video.hidden=true;poster.hidden=false;motion.setAttribute('aria-pressed','false');motion.textContent='Reproduzir apresentação'}
 motion.addEventListener('click',async()=>{if(!video.hidden){stopVideo();return}const serial=++videoToken;motionStatus.textContent='';const economical=innerWidth<700||matchMedia('(prefers-reduced-motion: reduce)').matches||navigator.connection?.saveData||['off','minimal'].includes(window.MO_MOTION?.effective());video.src='professor-nexus/assets/professor-nexus-'+(economical?'30':'60')+'fps.mp4';video.hidden=false;poster.hidden=true;motion.textContent='Parar apresentação';motion.setAttribute('aria-pressed','true');try{await video.play()}catch(e){if(serial===videoToken){stopVideo();motionStatus.textContent='Vídeo indisponível neste navegador.'}}});video.addEventListener('ended',()=>{stopVideo()});
 const intro=make('div');intro.append(make('p','pn-kicker','INTELIGÊNCIA PEDAGÓGICA'),make('h2',null,'Professor Nexus'),make('p','pn-small','Precisão. Conhecimento. Evolução.'),make('p','pn-small','Apresentação original. Movimento somente por escolha do usuário.'),motion,motionStatus);
 hero.append(art,intro);shell.append(hero);
 const tabs=make('div','pn-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Áreas do Professor Nexus');shell.append(tabs);
 const panels=[],buttons=[];
 ['Correção','Histórico','Evolução'].forEach((label,i)=>{const b=button(label);b.id='pn-tab-'+i;b.setAttribute('role','tab');b.setAttribute('aria-controls','pn-panel-'+i);tabs.append(b);buttons.push(b);const p=make('section','pn-panel');p.id='pn-panel-'+i;p.setAttribute('role','tabpanel');p.setAttribute('aria-labelledby',b.id);shell.append(p);panels.push(p);b.addEventListener('click',()=>select(i));b.addEventListener('keydown',e=>{let n=e.key==='ArrowRight'?(i+1)%3:e.key==='ArrowLeft'?(i+2)%3:e.key==='Home'?0:e.key==='End'?2:null;if(n!==null){e.preventDefault();select(n);buttons[n].focus()}})});
 function select(i){panels.forEach((p,k)=>{p.hidden=i!==k;buttons[k].setAttribute('aria-selected',String(i===k));buttons[k].tabIndex=i===k?0:-1})}
 const form=panels[0];form.append(make('h3',null,'Prepare sua redação'),make('p','pn-small','Franquia definida: 3 correções por semana para alunos. Administrador sem limite pedagógico. Saldo real ainda indisponível.'),make('div','pn-rule','Correção por IA bloqueada. Esta área apenas prepara a fotografia localmente.'));
 const label=make('label',null,'Fotografia da redação');label.htmlFor='pn-photo';const photo=make('input');photo.id='pn-photo';photo.type='file';photo.accept='image/jpeg,image/png,image/webp';
 const preview=make('img','pn-preview');preview.alt='Fotografia selecionada, não enviada';preview.hidden=true;
 const msg=make('p','pn-status','A fotografia permanece neste dispositivo. Nenhuma franquia será consumida.');msg.setAttribute('role','status');
 const controls=make('div','pn-controls'),prepare=button('Conferir fotografia','pn-primary'),remove=button('Remover');prepare.disabled=remove.disabled=true;controls.append(prepare,remove);
 form.append(label,photo,preview,msg,controls);
 panels[1].append(make('h3',null,'Histórico'),make('p','pn-small','Sem registros nesta candidata. O histórico individual dependerá do servidor autenticado.'));
 panels[2].append(make('h3',null,'Evolução'),make('p','pn-small','Sem resultados aferidos. Comparações exigem critérios equivalentes e correções auditadas.'));
 const handoff=make('details','pn-detail pn-personal');handoff.append(make('summary',null,'Uso individual · GPT-6.2 Sol'),make('p','pn-small','Fluxo manual pelo seu ChatGPT atual. Não é conexão automática, não envia foto, não usa API e não registra franquia no MO.'),make('p','pn-small','Copie o comando, volte ao chat do projeto e anexe sua fotografia. Confirme a transcrição antes da correção.'));
 const command=make('textarea');command.readOnly=true;command.rows=5;command.setAttribute('aria-label','Comando do piloto individual');command.value="Professor Nexus — PILOTO INDIVIDUAL. Tema: [informar]. Anexo: fotografia da minha redação. Etapa 1: transcreva literalmente as linhas numeradas, sem corrigir, indicando trechos ilegíveis. Aguarde minha confirmação. Etapa 2: somente após confirmação, avalie pelo edital PMSC 002/CCP/2026 consolidado em 03/12/2026, item 11; consulte a fonte oficial arquivada ou solicite sua apresentação se indisponível. NC global até 20, NE/TL, desconto de linhas conforme edital; não invente pesos internos, evidências ou nota oficial. Apresente nota estimada, erros fundamentados por linha, critérios de conteúdo e plano de melhoria. Sinalize incertezas e hipóteses de nota zero para revisão. Identifique o resultado como experimental, não calibrado. Não credite XP, questões, revisões ou franquia no MO; não importe automaticamente.";
 const copy=button('Copiar comando'),copyStatus=make('p','pn-small');copyStatus.setAttribute('role','status');copy.onclick=async()=>{try{await navigator.clipboard.writeText(command.value);copyStatus.textContent='Comando copiado.'}catch{command.focus();command.select();copyStatus.textContent='Selecione e copie manualmente o comando.'}};
 handoff.append(command,copy,copyStatus);form.append(handoff);
 const resetNative=nativePanel(form,panels[1],panels[2]);
 photo.addEventListener('change',()=>{const file=photo.files?.[0];clear(false);if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024||file.size===0){clear();msg.textContent='Arquivo inválido. Use JPG, PNG ou WebP de até 10 MB.';return}const id=token;url=URL.createObjectURL(file);preview.src=url;preview.hidden=false;remove.disabled=false;preview.decode().then(()=>{if(token!==id)return;if(preview.naturalWidth*preview.naturalHeight>25000000||Math.min(preview.naturalWidth,preview.naturalHeight)<300){clear();msg.textContent='Dimensões fora do intervalo: mínimo 300 px por lado, máximo 25 megapixels.';return}ready=true;prepare.disabled=false;msg.textContent='Imagem aberta. Confira se todas as linhas estão visíveis.'}).catch(()=>{if(token===id){clear();msg.textContent='Não foi possível abrir a imagem.'}})});
 prepare.addEventListener('click',()=>{if(ready)msg.textContent='Dimensões: '+preview.naturalWidth+' × '+preview.naturalHeight+' px. Legibilidade e transcrição ainda não aferidas. Nenhum envio realizado.'});
 remove.addEventListener('click',()=>clear());
 toggle.addEventListener('click',()=>{shell.hidden=!shell.hidden;toggle.setAttribute('aria-expanded',String(!shell.hidden));toggle.textContent=shell.hidden?'Abrir professor':'Minimizar professor';if(shell.hidden){clear();stopVideo();resetNative()}});
 release=()=>{clear();stopVideo();resetNative();section.remove()};select(0);
}
window.MO_PN=Object.freeze({mount,dispose(){release();release=()=>{}}});
window.addEventListener('pagehide',()=>window.MO_PN.dispose());
})();
