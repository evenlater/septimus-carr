// The page a reader can make from a ranked shelf on Your Shelf (/shelf/yours/). shelf-yours.js calls these:
//   scShelf.page(shelf, options)  gives back {html, block, body, attr}. html is a whole page. block is the same thing to
//                                 paste into a page or post that already exists: it takes that site's fonts, every rule
//                                 in it starts with .ranked, and it has no blank lines, which would break it in Markdown.
//                                 Neither has any scripts.
//   scShelf.post(shelf, options)  the same list as {html, text}, for editors like Substack's and Medium's: no colors, only bold, italics and links
//   scShelf.pictures(shelf, options, fonts)  the same list as PNG pictures, ten or so titles to each: [{from, to, blob}]
//   scShelf.fonts(address, page)  the fonts that page needs, ready to go inside it
// Colors are here; words are in data/shelfyours.yaml.
{
const hash=s=>{let h=7;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h}; // two lists on one page each need a switch of their own
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
// each color: page, words, accents
const COLORS=[['lilac','#F0E8F5','#2A0E38','#7D2C66'],['white','#FFFFFF','#221A29','#8E2438'],['rose','#FBECEE','#43122A','#9C2848'],['sky','#E9F1F8','#14294A','#2A558C'],['sage','#EDF2E7','#1B3228','#39663F'],['plum','#2A0E38','#F3EAF8','#DDBD72']];
// the squares: color, number
const SQUARES=[['#8E2438','#FCEBDF'],['#2F4B8F','#EEF1FA'],['#C4A055','#2A1605'],['#1F5C4A','#EAF3EA'],['#E2A3AE','#3B0F22'],['#5E3278','#F5EAFB'],['#A5C9E0','#10263A'],['#AD4A2A','#FFF1E4'],['#2B6A73','#EBF6F5'],['#D9C49A','#33241A']];
const rgb=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)),far=(a,b)=>Math.hypot(...rgb(a).map((v,i)=>v-rgb(b)[i]));
const look=s=>{const C=COLORS.find(c=>c[0]==s.p?.c)||COLORS[0],Q=SQUARES.filter(q=>far(q[0],C[1])>70);return{C,sq:n=>Q[(n+(n/Q.length|0)*3)%Q.length]}};
const say=(s,i)=>s.p?.w?.[i]||['',''],left=s=>s.b.filter((_,i)=>!s.o.includes(i)).map(([t,a])=>t+(a?', '+a:''));
// what a reader writes may use <b> <i> <em> <strong> <u> <br> and <a href="https://...">. A tag works once it is closed, so a half-typed
// one can't run on down the page, or down the site it's pasted into. Anything else shows as typed. Gives back paragraphs, one to a line
const TAG=/(<\/?(?:b|i|em|strong|u)>|<\/a>|<a href=["'“”]?https?:\/\/[^\s"'“”<>]+["'“”]?>|<br ?\/?>|\n)/i,isA=t=>/^<a /i.test(t);
const rich=m=>{
  const T=String(m??'').split(TAG),pair={},wait=[],open=[],P=['']; // every second piece is a tag or a new line
  T.forEach((t,i)=>{
    if(!(i%2)||t=='\n'||/^<br/i.test(t))return;
    const n=/\w+/.exec(t)[0].toLowerCase();if(t[1]!='/'){wait.push([n,i]);return}
    const k=wait.map(x=>x[0]).lastIndexOf(n);if(k<0)return;
    const at=wait[k][1];wait.length=k;if(n=='a'&&T.some((x,j)=>j>at&&pair[j]&&isA(x)))return; // no links inside links
    pair[at]=pair[i]=n;
  });
  const put=h=>P[P.length-1]+=h,ends=()=>open.map(x=>`</${x[0]}>`).reverse().join('');
  T.forEach((t,i)=>{
    if(!(i%2)||!pair[i]&&t!='\n'&&!/^<br/i.test(t))put(esc(t));
    else if(t=='\n'){put(ends());P.push(open.map(x=>x[1]).join(''))}
    else if(!pair[i])put('<br>');
    else if(t[1]=='/')put(`</${open.pop()[0]}>`);
    else{const h=isA(t)?`<a href="${esc(/https?:[^\s"'“”<>]+/i.exec(t)[0])}" target="_blank" rel="noopener">`:`<${pair[i]}>`;open.push([pair[i],h]);put(h)}
  });
  return P.filter(l=>l.replace(/<(?!br)[^>]*>/g,'').trim());
};
const line=m=>rich(m).join(' '),text=m=>rich(m).map(l=>`<p>${l}</p>`).join('');
const byline=(s,w)=>s.p?.by?w.rankedby.replace('NAME',s.p.by):'';

const HEAD="'Cormorant Garamond',Georgia,serif",TEXT="'EB Garamond',Georgia,serif";
// only when the page stands alone. Hugo and others wrap a file in the site's own template, and then these must not touch it
const PAGE=`html:has(>body>main>.ranked){background:var(--page)}
body:has(>main>.ranked){margin:0}
@page{margin:0}
@media print{html{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
`;
const STYLE=`.ranked{color:var(--ink);background:var(--page);font:19px/1.5 ${TEXT};text-align:left;-webkit-text-size-adjust:100%}
.ranked *{box-sizing:border-box;min-width:0}
.ranked .in{max-width:800px;margin:0 auto;padding:clamp(28px,6vw,64px) max(18px,4vw)}
.ranked .name,.ranked .ti,.ranked .no{font-family:${HEAD};font-weight:600;font-variant-numeric:lining-nums;margin:0;padding:0;border:0;color:inherit;text-transform:none}
.ranked p,.ranked ol,.ranked li{margin:0;padding:0;max-width:none;background:none;text-indent:0;font-size:inherit;line-height:inherit;color:inherit}
.ranked ol{list-style:none}
.ranked .name{font-size:clamp(40px,8vw,70px);line-height:.98;letter-spacing:-.02em;text-wrap:balance;overflow-wrap:break-word}
.ranked .by{font-style:italic;color:var(--accent);font-size:21px;margin-top:10px}
.ranked .lead{font-size:21px;line-height:1.45;margin-top:18px;max-width:62ch}
.ranked .ribbon{display:flex;height:7px;margin-top:clamp(20px,3.4vw,30px)}
.ranked .ribbon i{flex:1;background:var(--c)}
.ranked .tog{position:absolute;opacity:0}
.ranked .bar{display:flex;justify-content:flex-end;border-bottom:1px solid var(--rule)}
.ranked .bar label{display:flex;align-items:center;gap:9px;margin:0;padding:11px 0;font-size:17px;font-weight:400;cursor:pointer}
.ranked .bar label::before{content:"";width:34px;height:18px;border-radius:9px;background:radial-gradient(circle at 25px 9px,var(--page) 6px,transparent 6.6px) var(--accent)}
.ranked .tog:not(:checked)~.bar label::before{background:radial-gradient(circle at 9px 9px,var(--page) 6px,transparent 6.6px) var(--soft)}
.ranked .tog:focus-visible~.bar label{outline:2px solid var(--accent);outline-offset:3px}
.ranked li{display:grid;grid-template-columns:50px minmax(0,1fr) auto;column-gap:20px;align-items:start;padding:20px 0;border-bottom:1px solid var(--rule);break-inside:avoid}
.ranked .no{width:50px;height:50px;display:grid;place-content:center;background:var(--c);color:var(--n);font-size:29px;line-height:1;padding-bottom:2px}
.ranked .ti{font-size:29px;line-height:1.1;letter-spacing:-.01em;text-wrap:balance;overflow-wrap:break-word}
.ranked .au{display:inline-block;font-style:italic;font-size:19px;line-height:1.35}
.ranked .plain{margin-top:12px}
.ranked .prize{font-style:italic;color:var(--accent);max-width:200px;text-align:right;line-height:1.25;padding-top:6px}
.ranked .say{grid-column:2/4;max-width:62ch;overflow-wrap:break-word}
.ranked .say p{margin-top:9px}
.ranked .plain li,.ranked .tog:not(:checked)~ol li{column-gap:14px;grid-template-columns:32px minmax(0,1fr) auto;padding:9px 0;align-items:center}
.ranked .plain .no,.ranked .tog:not(:checked)~ol .no{width:32px;height:32px;font-size:20px}
.ranked .plain .ti,.ranked .tog:not(:checked)~ol .ti{font-size:23px;display:inline;margin-right:9px}
.ranked .plain .prize,.ranked .tog:not(:checked)~ol .prize{padding-top:0}
.ranked .tog:not(:checked)~ol .say{display:none}
.ranked .rest{margin-top:24px}
.ranked .made{margin-top:28px;font-size:16px}
.ranked .by i,.ranked .by em,.ranked .prize i,.ranked .prize em{font-style:normal}
.ranked a{color:inherit;text-decoration-thickness:1px;text-underline-offset:3px}
@media(max-width:560px){.ranked li{grid-template-columns:42px minmax(0,1fr);column-gap:14px}.ranked .no{width:42px;height:42px;font-size:25px;grid-row:1/3}.ranked .ti{font-size:26px}.ranked .prize,.ranked .plain .prize{grid-column:2;text-align:left;max-width:none;padding-top:1px}.ranked .say{grid-column:1/3}.ranked .plain li,.ranked .tog:not(:checked)~ol li{grid-template-columns:32px minmax(0,1fr)}.ranked .plain .no,.ranked .tog:not(:checked)~ol .no{align-self:start;margin-top:2px}}
@media print{.ranked,.ranked *{print-color-adjust:exact;-webkit-print-color-adjust:exact}.ranked{display:table;width:100%;font-size:12pt;line-height:1.42}.ranked .edge{display:table-header-group;break-inside:avoid}.ranked .edge.f{display:table-footer-group}.ranked .edge::before{content:"";display:block;height:.6in}.ranked .in{max-width:none;padding:0 .8in}.ranked .name{font-size:38pt}.ranked .bar label{display:none}.ranked .bar{height:8px}.ranked li{padding:12px 0}.ranked .no{width:38px;height:38px;font-size:22px}.ranked .ti{font-size:17pt}.ranked .au{font-size:12pt}.ranked .lead{font-size:13pt}}`;
const FACES=[['Cormorant Garamond','normal',600,'cormorant-garamond-latin-600-normal'],['EB Garamond','normal',400,'eb-garamond-latin-400-normal'],['EB Garamond','italic',400,'eb-garamond-latin-400-italic'],['Cormorant Garamond','normal',600,'cormorant-garamond-latin-ext-600-normal',1],['EB Garamond','normal',400,'eb-garamond-latin-ext-400-normal',1],['EB Garamond','normal',700,'eb-garamond-latin-700-normal',2]]; // 1: only for letters like č and ō. 2: only for bold
const LATIN='U+0-FF,U+131,U+152-153,U+2BB-2BC,U+2C6,U+2DA,U+2DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',EXT='U+100-130,U+132-151,U+154-2BA,U+2BD-2C5,U+2C7-2CC,U+2CE-2D7,U+2DD-2FF,U+1E00-1E9F,U+1EF2-1EFF,U+20A0-20AB,U+20AD-20C0,U+2C60-2C7F,U+A720-A7FF';
const faces=src=>FACES.filter(f=>src(f[3])).map(([n,s,w,f,x])=>`@font-face{font-family:'${n}';font-style:${s};font-weight:${w};font-display:swap;src:url(${src(f)}) format('woff2');unicode-range:${x==1?EXT:LATIN}}`).join('\n');
const needsExt=t=>/[\u0100-\u0130\u0132-\u0151\u0154-\u02ba\u1e00-\u1eff]/.test(t);

// s: {n, b: [[title, author]], o: [places in b, best first], p: {by, x: opening, c: color, q: no credit line, w: {place: [prize, note]}}}
// o: {words, home: Your Shelf's address, src: a font's name to its address}
scShelf.COLORS=COLORS;
scShelf.page=(s,o)=>{
  const w=o.words,p=s.p||{},{C,sq}=look(s),name=s.n||w.noname,by=byline(s,w),noted=s.o.some(i=>say(s,i)[1]),rest=left(s),id='ranked-'+hash(name+s.o.length).toString(36),c=n=>`--c:${sq(n)[0]};--n:${sq(n)[1]}`;
  const make=(H1,H)=>{
    const row=(i,n)=>{const[t,a]=s.b[i],[z,m]=say(s,i);return`  <li style="${c(n)}">
    <span class="no">${n+1}</span>
    <div><${H} class="ti">${esc(t)}</${H}>${a?` <span class="au">${esc(a)}</span>`:''}</div>${z?`
    <span class="prize">${line(z)}</span>`:''}${m?`
    <div class="say">${text(m)}</div>`:''}
  </li>`};
    return`<div class="ranked" style="${attr}"><div class="edge"></div><div class="in">
<${H1} class="name">${esc(name)}</${H1}>${by?`
<p class="by">${line(by)}</p>`:''}${p.x?`
<div class="lead">${text(p.x)}</div>`:''}
<div class="ribbon" aria-hidden="true">${s.o.map((_,n)=>`<i style="--c:${sq(n)[0]}"></i>`).join('')}</div>
${noted?`<input type="checkbox" class="tog" id="${id}" checked>
<div class="bar"><label for="${id}">${esc(w.shownotes)}</label></div>
`:''}<ol${noted?'':' class="plain"'}>
${s.o.map(row).join('\n')}
</ol>${rest.length?`
<p class="rest"><b>${esc(w.alsoread)}</b> ${esc(rest.join('; '))}</p>`:''}${p.q?'':`
<p class="made"><a href="${esc(o.home)}" target="_blank" rel="noopener">${esc(w.madeat)}</a></p>`}
</div><div class="edge f"></div></div>`};
  const attr=`--page:${C[1]};--ink:${C[2]};--accent:${C[3]};--rule:${C[2]}2e;--soft:${C[2]}73`;
  const body=make('h1','h2');
  const block=`<style>\n${STYLE.replaceAll(HEAD,'inherit').replaceAll(TEXT,'inherit').replace('font:19px/1.5 inherit','font-size:19px;line-height:1.5;font-family:inherit')}\n</style>\n${make('h2','h3')}\n`.replace(/\n\s*\n/g,'\n');
  return{attr,body,block,html:`<!DOCTYPE html>
<html lang="en" style="${attr}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(name)}</title>
<style>
${PAGE}${STYLE}
</style>
</head>
<body>
<main>
${body}
</main>
<!-- The rest is only the fonts: Cormorant Garamond and EB Garamond, copyright their project authors, SIL Open Font License 1.1 (openfontlicense.org) -->
<style>
${faces(o.src)}
</style>
</body>
</html>
`};
};

scShelf.post=(s,o)=>{
  const w=o.words,p=s.p||{},by=byline(s,w),rest=left(s);
  const html=`<h2>${esc(s.n||w.noname)}</h2>${by?`<p><em>${line(by)}</em></p>`:''}${text(p.x)}`+s.o.map((i,n)=>{
    const[t,a]=s.b[i],[z,m]=say(s,i);return`<p><strong>${n+1}. ${esc(t)}</strong>${a?', '+esc(a):''}${z?` <em>(${line(z)})</em>`:''}</p>${text(m)}`}).join('')
    +(rest.length?`<p><strong>${esc(w.alsoread)}</strong> ${esc(rest.join('; '))}</p>`:'')+(p.q?'':`<p><a href="${esc(o.home)}">${esc(w.madeat)}</a></p>`);
  const d=new DOMParser().parseFromString(html.replace(/<br>/g,'\n'),'text/html');
  return{html,text:[...d.body.children].map(e=>e.textContent).join('\n\n')};
};

/* Pictures: the page is laid out in a hidden frame to find its height, then drawn by the browser itself, by way of an SVG */
const WIDE=600,SHARP=2.5,EACH=10; // narrow, so the words are still readable when a phone shrinks the picture
const draw=async(ranked,css)=>{
  const f=document.createElement('iframe');f.style.cssText=`position:fixed;left:-9999px;top:0;width:${WIDE}px;height:600px;border:0;visibility:hidden`;f.setAttribute('sandbox','allow-same-origin');
  f.srcdoc=`<!DOCTYPE html><style>body{margin:0}${css}</style>${ranked.outerHTML}`;
  await new Promise(y=>{f.onload=y;document.body.append(f)});
  const d=f.contentDocument;await Promise.all([...d.fonts].map(x=>x.load().catch(()=>{})));
  const high=Math.ceil(d.querySelector('.ranked').getBoundingClientRect().height);f.remove();
  const x=document.createElement('div'),st=document.createElement('style');st.textContent=css;x.append(st,document.importNode(ranked,true));
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDE}" height="${high}"><foreignObject width="${WIDE}" height="${high}">${new XMLSerializer().serializeToString(x)}</foreignObject></svg>`;
  const i=new Image;i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);await i.decode();
  const c=document.createElement('canvas'),k=Math.min(SHARP,16000/high);c.width=WIDE*k;c.height=high*k;const ink=c.getContext('2d');ink.fillStyle=ranked.style.getPropertyValue('--page');ink.fillRect(0,0,c.width,c.height);ink.drawImage(i,0,0,c.width,c.height);
  return new Promise((y,n)=>c.toBlob(b=>b?y(b):n(),'image/png'));
};
scShelf.pictures=async(s,o,src)=>{
  const css=STYLE.replace(/@media print\{[^]*$/,'')+'.ranked .bar{height:8px}.ranked a{text-decoration:none}'+faces(src),n=s.o.length,out=[];
  const body=scShelf.page(s,{...o,src}).body;
  for(let a=0;a<n;){
    const z=n-a<=EACH+2?n:a+EACH,r=new DOMParser().parseFromString(body,'text/html').querySelector('.ranked'),cut=q=>r.querySelectorAll(q).forEach(e=>e.remove());
    cut('.tog,.bar label');[...r.querySelectorAll('li')].forEach((e,i)=>{if(i<a||i>=z)e.remove()});
    if(a)cut('.name,.by,.lead,.ribbon');if(z<n)cut('.rest,.made'); // the heading goes on the first one, the closing lines on the last
    out.push({from:a+1,to:z,blob:await draw(r,css)});a=z;
  }
  return out;
};

const url=b=>new Promise((y,n)=>{const r=new FileReader;r.onload=()=>y(r.result.replace(/^data:[^;,]*/,'data:font/woff2'));r.onerror=n;r.readAsDataURL(b)});
// the fonts go inside the page, so it looks the same anywhere. The ones for letters like č and ō, and for bold, only go in when they're needed
scShelf.fonts=async(at,page)=>{
  const got={},need=[true,needsExt(page),/<(?:b|strong)>/.test(page)];
  await Promise.all(FACES.filter(f=>need[f[4]||0]).map(async f=>{try{const r=await fetch(at+f[3]+'.woff2');if(r.ok)got[f[3]]=await url(await r.blob())}catch{}}));
  return f=>got[f];
};
}
