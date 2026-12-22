(function(){
'use strict';
var fx=document.getElementById('nxFx');
if(fx){var h='';for(var i=0;i<22;i++){var s=1+Math.random()*2.4;h+='<i style="left:'+(Math.random()*100).toFixed(1)+'%;top:'+(Math.random()*100).toFixed(1)+'%;width:'+s.toFixed(1)+'px;height:'+s.toFixed(1)+'px;--d:'+(4+Math.random()*6).toFixed(1)+'s;--l:-'+(Math.random()*8).toFixed(1)+'s"></i>';}fx.innerHTML=h;}
var st=document.getElementById('nxStreams');
if(st){var hx='0123456789ABCDEF',o='';for(var c=0;c<5;c++){var t='';for(var k=0;k<46;k++)t+=hx[Math.floor(Math.random()*16)];o+='<span style="--d:'+(8+c*2.5)+'s">'+t+t+'</span>';}st.innerHTML=o;}
})();
(function(){
var d=document,n=Date.now();
var l=d.createElement('link');l.rel='stylesheet';l.href='nexus-robo.css?t='+n;d.head.appendChild(l);
var r=d.createElement('script');r.src='nexus-robo.js?t='+n;d.body.appendChild(r);
var a=d.createElement('script');a.src='config.js';
a.onload=function(){var b=d.createElement('script');b.src='nexus-normas.js?t='+Date.now();d.body.appendChild(b)};
d.body.appendChild(a);
})();
