/* Nomes das abas nativas do app.js, trocados so na tela (menu e titulo). Nao altera dados nem regras. */
(function(){
'use strict';
const MAP={'Questões':'Lançar Questões','Revisões':'Registrar Revisão','BASE 179':'Assuntos 179','Núcleo de Estudo':'Aulas e Materiais'};
const nav=document.getElementById('nav'),head=document.getElementById('heading');
function swap(root){
 if(!root)return;
 const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;
 while((n=w.nextNode())){const t=n.nodeValue.trim();if(Object.prototype.hasOwnProperty.call(MAP,t))n.nodeValue=n.nodeValue.replace(t,MAP[t])}
}
let q=0;
function run(){q=0;swap(nav);swap(head)}
function queue(){if(!q)q=requestAnimationFrame(run)}
const o={childList:true,subtree:true,characterData:true};
if(nav)new MutationObserver(function(){swap(nav)}).observe(nav,o);
if(head)new MutationObserver(function(){swap(head)}).observe(head,o);
run();
})();
