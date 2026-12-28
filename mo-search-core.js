/* Pesquisa curricular: índice e regras de consulta isolados da interface. */
(function(g){'use strict';
function create(BASE){
function norm(x){return x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')}
function searchNorm(value){return norm(String(value??'')).replace(/[ºª°]/g,'').replace(/\b\d{1,3}(?:\.\d{3})+\b/g,m=>m.replace(/\./g,'' )).replace(/[–—−]/g,'-').replace(/\b(\d+)\s*\/\s*pmsc\s*\/\s*(\d{4})\b/g,'$1/$2').trim();}
function searchWords(value){return searchNorm(value).match(/[a-z]+|\d+[a-z]?(?:-\d*[a-z])?/g)||[];}
const SEARCH_ALIASES=[
 ['Legislação Institucional',['legislacao institucional','institucional']],
 ['Direito Constitucional',['direito constitucional','constitucional']],
 ['Português',['portugues','lingua portuguesa']],
 ['Direito Penal',['direito penal','penal']],
 ['Direito Processual Penal',['direito processual penal','direito processo penal','processual penal','processo penal']],
 ['Direito Penal Militar',['direito penal militar','penal militar']],
 ['Leis Especiais',['leis especiais','legislacao especial','legislacao penal especial']],
 ['Legislação de Trânsito',['legislacao de transito','legislacao transito','transito']],
 ['Informática',['informatica','tecnologia da informacao']]
].flatMap(([d,aliases])=>aliases.map(a=>({d,a}))).sort((a,b)=>b.a.length-a.a.length);
const SEARCH_CODES=[['cf','constituicao federal'],['ce/sc','constituicao estadual de santa catarina','constituicao estadual','ce sc'],['cpp','codigo de processo penal','codigo processo penal'],['cpm','codigo penal militar'],['cp','codigo penal'],['ctb','codigo de transito brasileiro','codigo de transito'],['eca','estatuto da crianca e do adolescente'],['lgpd','lei geral de protecao de dados']];
const SEARCH_CODE_TERMS=SEARCH_CODES.flatMap(([code,...aliases])=>aliases.map(a=>({code,a}))).sort((a,b)=>b.a.length-a.a.length);
function searchArticleRanges(value){const text=searchNorm(value),out=[];const pat=/\b(?:artigos?|arts?)\.?\s*(\d+)(?:\s*-\s*([a-z])\b)?(?:\s*(?:a|-)\s*(\d+)(?:\s*-\s*([a-z])\b)?)?/g;for(const m of text.matchAll(pat)){const lo=Number(m[1]),hi=m[3]?Number(m[3]):lo;out.push({lo,hi,ls:m[2]||'',hs:m[4]||(!m[3]?m[2]||'':'')});let rest=text.slice(m.index+m[0].length);const list=/^\s*(?:e|,)\s*(\d+)(?:\s*-\s*([a-z])\b)?/.exec(rest);if(list)out.push({lo:Number(list[1]),hi:Number(list[1]),ls:list[2]||'',hs:list[2]||''});}return out;}
const SEARCH_INDEX=BASE.map(x=>{const title=searchNorm(x.assunto),d=searchNorm(x.disciplina),code=SEARCH_CODES.find(([c])=>new RegExp('^'+c+'(?=\\s|,|$)').test(title))?.[0]||'';const laws=Array.from(title.matchAll(/\b(?:lei(?:\s+(?:estadual|complementar))?|decreto|portaria)\s*(?:n[.o]?\s*)?(\d+)\s*\/\s*(\d{4})/g),m=>({n:m[1],y:m[2]}));return {x,title,d,code,laws,words:searchWords(title+' '+d),articles:searchArticleRanges(title)};});
function searchArticleMatch(r,n,suffix){if(n<r.lo||n>r.hi)return false;if(!suffix)return !(n===r.lo&&r.ls);if(r.lo===r.hi){return r.ls!==''&&suffix>=r.ls&&suffix<=r.hs;}return (n===r.lo&&r.ls&&suffix>=r.ls)||(n===r.hi&&r.hs&&suffix<=r.hs);}
// Pesquisa 2.1: listas de artigos no mesmo contexto legal; busca somente na matriz.
function searchArticleQuery(value){
 const refs=[],text=value;
 const one=String.raw`(\d+)(?:\s*-\s*([a-z])\b|([a-z])\b|[ \t]+([a-z])\b(?!\s*(?:\d|(?:artigos?|arts?)\b)))?(?![a-z0-9])`;
 const prefix=/\b(?:artigos?|arts?)\.?\s*/g;
 const parseAt=(pos)=>{const m=new RegExp('^'+one).exec(text.slice(pos));if(!m)return null;const n=Number(m[1]),suffix=m[2]||m[3]||m[4]||'';return {n,suffix,end:pos+m[0].length};};
 let rest='',last=0,m;
 while((m=prefix.exec(text))){
  let r=parseAt(prefix.lastIndex);if(!r)continue;
  rest+=text.slice(last,m.index)+' ';let end=r.end;
  for(;;){
   const range=/^\s*(?:a|-)\s*(?=\d)/.exec(text.slice(end));
   if(range){const hi=parseAt(end+range[0].length);if(hi&&hi.n>=r.n){refs.push({n:r.n,suffix:r.suffix,hi:hi.n,hs:hi.suffix});end=hi.end;}else refs.push({n:r.n,suffix:r.suffix});}
   else refs.push({n:r.n,suffix:r.suffix});
   const sep=/^\s*(?:,|;|\be\b)\s*(?=\d)/.exec(text.slice(end));if(!sep)break;
   const next=parseAt(end+sep[0].length);if(!next)break;r=next;end=r.end;
  }
  last=end;prefix.lastIndex=end;
 }
 rest+=text.slice(last);return {refs:[...new Map(refs.map(r=>[JSON.stringify(r),r])).values()],rest:rest.trim()};
}
function searchReferenceMatch(r,a){
 if(a.hi===undefined)return searchArticleMatch(r,a.n,a.suffix);
 if(a.n===a.hi){if(!a.suffix&&!a.hs)return searchArticleMatch(r,a.n,'');if(a.suffix&&a.hs)return Array.from({length:26},(_,i)=>String.fromCharCode(97+i)).some(s=>s>=a.suffix&&s<=a.hs&&searchArticleMatch(r,a.n,s));}
 const lo=Math.max(r.lo,a.n),hi=Math.min(r.hi,a.hi);if(lo>hi)return false;
 if(lo<hi)return true;
 if(lo===a.n&&a.suffix){return Array.from({length:26},(_,i)=>String.fromCharCode(97+i)).some(s=>s>=a.suffix&&searchArticleMatch(r,lo,s));}
 if(lo===a.hi&&a.hs){return searchArticleMatch(r,lo,'')||Array.from({length:26},(_,i)=>String.fromCharCode(97+i)).some(s=>s<=a.hs&&searchArticleMatch(r,lo,s));}
 return searchArticleMatch(r,lo,'')||Array.from({length:26},(_,i)=>String.fromCharCode(97+i)).some(s=>searchArticleMatch(r,lo,s));
}
function intelligentSearch(value,discipline=''){
 const raw=searchNorm(value);const pool=SEARCH_INDEX.filter(e=>!discipline||e.x.disciplina===discipline);
 if(!raw)return pool.map(e=>e.x);
 const id=/^#\s*(\d{1,3})$/.exec(raw);if(id)return pool.filter(e=>e.x.id==='#'+id[1].padStart(3,'0')).map(e=>e.x);
 if(raw.startsWith('#'))return [];
 const exact= /^\d{1,3}$/.test(raw)?'#'+raw.padStart(3,'0'):null;
 const dis=SEARCH_ALIASES.find(({a})=>raw===a);if(dis)return pool.filter(e=>e.x.disciplina===dis.d).map(e=>e.x);
 let q=raw,scope='',code='';
 // Recognise compound names before shorter phrases; avoid interpreting "penal" in a law title as a scope.
 const prefix=SEARCH_ALIASES.find(({a})=>a.includes(' ')&&q.startsWith(a+' '));if(prefix){scope=prefix.d;q=q.slice(prefix.a.length).trim();}
 for(const alias of SEARCH_CODE_TERMS){if(q===alias.a||q.startsWith(alias.a+' ')){q=alias.code+q.slice(alias.a.length);break;}}
 const codeHit=SEARCH_CODES.find(([c])=>q===c||q.startsWith(c+' ')||q.startsWith(c+','));if(codeHit){code=codeHit[0];q=q.slice(code.length).replace(/^\s*,?\s*/,'');}
 const parsedArticles=searchArticleQuery(q),articles=parsedArticles.refs;q=parsedArticles.rest;const article=articles.length>0;
 const law=/\b(\d+)\s*\/\s*(\d{4})\b/.exec(q);if(law)q=q.replace(law[0],' ').trim();
 const tokens=searchWords(q).filter(w=>!['de','da','do','das','dos','e','n','no','numero'].includes(w));
 if(!tokens.length&&!scope&&!code&&!article&&!law)return [];
 const scores=[];for(const e of pool){if(scope&&e.x.disciplina!==scope)continue;if(code&&e.code!==code&&!(code==='lgpd'&&e.title.includes('lgpd')))continue;
  const matched=articles.filter(a=>e.articles.some(r=>searchReferenceMatch(r,a)));if(article&&!matched.length)continue;
  if(law&&!e.laws.some(l=>l.n===law[1]&&l.y===law[2]))continue;
  const exactId=!article&&!law&&!scope&&!code&&e.x.id===exact;
  const words=tokens.every(w=>/^\d/.test(w)?e.words.includes(w):e.words.some(t=>t===w||t.startsWith(w))||e.title.includes(w));
  if(!exactId&&!words)continue;
  let score=exactId?1000:0;
  if(article)score+=matched.length*120+matched.filter(a=>a.hi===undefined&&e.articles.some(r=>r.lo===a.n&&r.hi===a.n&&r.ls===a.suffix)).length*100;
  if(law)score+=100;else if(tokens.some(w=>e.laws.some(l=>l.n===w)))score+=80;
  if(q&&e.title.includes(q))score+=35;
  score+=tokens.reduce((s,w)=>s+(e.title.split(/[^a-z0-9]+/).includes(w)?8:e.words.includes(w)?3:0),0);
  scores.push({x:e.x,score});
 }
 return scores.sort((a,b)=>b.score-a.score||a.x.id.localeCompare(b.x.id)).map(e=>e.x);
}

return intelligentSearch;
}
g.MO_SEARCH=Object.freeze({create});
})(typeof window==='undefined'?globalThis:window);
