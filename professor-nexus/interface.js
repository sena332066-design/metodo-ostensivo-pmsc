/* Candidata isolada. Não lê conta, não chama API, não persiste foto nem nota. */
(function(){
'use strict';let release=()=>{};
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const button=(text,cls)=>{const b=make('button',cls,text);b.type='button';return b};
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
 photo.addEventListener('change',()=>{const file=photo.files?.[0];clear(false);if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024||file.size===0){clear();msg.textContent='Arquivo inválido. Use JPG, PNG ou WebP de até 10 MB.';return}const id=token;url=URL.createObjectURL(file);preview.src=url;preview.hidden=false;remove.disabled=false;preview.decode().then(()=>{if(token!==id)return;if(preview.naturalWidth*preview.naturalHeight>25000000||Math.min(preview.naturalWidth,preview.naturalHeight)<300){clear();msg.textContent='Dimensões fora do intervalo: mínimo 300 px por lado, máximo 25 megapixels.';return}ready=true;prepare.disabled=false;msg.textContent='Imagem aberta. Confira se todas as linhas estão visíveis.'}).catch(()=>{if(token===id){clear();msg.textContent='Não foi possível abrir a imagem.'}})});
 prepare.addEventListener('click',()=>{if(ready)msg.textContent='Dimensões: '+preview.naturalWidth+' × '+preview.naturalHeight+' px. Legibilidade e transcrição ainda não aferidas. Nenhum envio realizado.'});
 remove.addEventListener('click',()=>clear());
 toggle.addEventListener('click',()=>{shell.hidden=!shell.hidden;toggle.setAttribute('aria-expanded',String(!shell.hidden));toggle.textContent=shell.hidden?'Abrir professor':'Minimizar professor';if(shell.hidden){clear();stopVideo()}});
 release=()=>{clear();stopVideo();section.remove()};select(0);
}
window.MO_PN=Object.freeze({mount,dispose(){release();release=()=>{}}});
window.addEventListener('pagehide',()=>window.MO_PN.dispose());
})();
