(function(){
document.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('#back');if(!b)return;
 var v=document.querySelector('.viewlabel'),t=v?v.textContent:'';
 if(t!=='Bancos, blocos e meta de acerto'&&t!=='Acesso privado')return;
 e.preventDefault();e.stopImmediatePropagation();
 var ok=false;
 try{var u=new URL(document.referrer);ok=u.origin===location.origin&&u.pathname.indexOf('ostensivas')<0&&history.length>1}catch(_){}
 if(ok)history.back();else location.href='index.html';
},true);
})();
