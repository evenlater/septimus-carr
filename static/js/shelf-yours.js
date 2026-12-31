// Your Shelf (/shelf/yours/): a reader's own titles on spines, ranked. Nothing is sent to a server: shelves are kept
// in the reader's browser, and a shared link carries its whole list after the #. Words are in data/shelfyours.yaml.
{
const $=i=>document.getElementById(i),words=JSON.parse($('own-words').textContent),{TONES}=scShelf;
const KEY='carr-own-shelves-1',GUEST='carr-guest-shelf',MAX=150,LONG=160,NOTE=1200,SHORT=160;
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const hash=s=>{let h=7;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h};
const phone=()=>innerWidth<560;
// the words may use a few tags, and a new line in them is a line break; anything else shows as typed
const fmt=s=>esc(s??'').replace(/&#60;(\/?(?:b|i|em|strong|u)|br ?\/?)&#62;/gi,'<$1>').replace(/&#60;a href=(?:&#34;|&#39;|[“”])?(https?:\/\/(?:(?!&#3[49];|&#6[02];)[^\s“”])+)(?:&#34;|&#39;|[“”])?&#62;/gi,'<a href="$1" target="_blank" rel="noopener">').replace(/&#60;\/a&#62;/gi,'</a>').replace(/\n/g,'<br>');
const word=k=>`<span data-w="${k}">${fmt(words[k])}</span>`;
document.querySelectorAll('[data-w]').forEach(e=>e.innerHTML=fmt(words[e.dataset.w]));
scShelf.own={words,fmt}; // for the page where the words get written

/* ---- shelves: {n: name, b: [[title, author], …], o: [places in b, best first], p: the page made from it, if there is one} ----
   p: {by: who ranked it, x: opening, c: color, q: true for no credit line, w: {place in b: [prize, note]}}
   by, x, prizes and notes are kept as typed, tags and all. shelf-page.js turns the tags into bold, italics and links */
const clean=(s,n)=>String(s??'').replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e\ufeff]+/g,' ').replace(/\s+/g,' ').trim().slice(0,n);
const lines=s=>String(s??'').slice(0,NOTE*2).split(/\r\n?|\n/).map(l=>clean(l,NOTE)).filter(Boolean).join('\n').slice(0,NOTE);
const paper=(p,at)=>{
  if(!p||typeof p!='object')return{};
  const w={};for(const i in p.w||{}){const k=at.get(+i),v=p.w[i];if(k==null||!Array.isArray(v))continue;const z=clean(v[0],SHORT),m=lines(v[1]);if(z||m)w[k]=[z,m]}
  return{p:{by:clean(p.by,SHORT),x:lines(p.x),q:!!p.q,c:scShelf.COLORS.some(c=>c[0]==p.c)?p.c:scShelf.COLORS[0][0],w}};
};
const proper=x=>{ // whatever comes out of storage or a link is checked before it is used
  if(!x||!Array.isArray(x.b))return null;
  const at=new Map,b=[];
  x.b.slice(0,MAX).forEach((r,i)=>{const t=clean(Array.isArray(r)?r[0]:r,LONG);if(t){at.set(i,b.length);b.push([t,clean(Array.isArray(r)?r[1]:'',80)])}});
  const o=[...new Set((Array.isArray(x.o)?x.o:[]).map(i=>at.get(i)).filter(i=>i!=null))];
  return b.length?{n:clean(x.n,60),b,o,...paper(x.p,at)}:null;
};
let all={},cur=null,guest=null,view='add',fresh=true,link='',lib=null,autoName='';
try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');for(const i in s.all||{}){const p=proper(s.all[i]);if(p)all[i]=p}cur=all[s.cur]?s.cur:Object.keys(all)[0]||null}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({cur,all}));return true}catch{return false}};
const sh=()=>guest||all[cur];
const keep=s=>{cur='s'+Date.now().toString(36)+Object.keys(all).length;all[cur]=s;save()};
const title=s=>s.n||'My shelf'; // a shelf with no name

/* ---- reading a pasted list or a file ---- */
const key=([t,a])=>(t+'|'+a).toLowerCase();
const star=t=>t.replace(/(^|[\s“"'(])\*{1,2}([^*]+)\*{1,2}(?=$|[\s.,:;!?”"')’])/g,'$1$2'); // *Italics* from Markdown
const bar=c=>clean(String(c??'').replace(/\|/g,' '),LONG);
// rows of cells to [title, author]. A heading row says which column is which; without one it's the first two that aren't empty
const columns=R=>{
  const at=n=>R[0]?.findIndex(h=>bar(h).toLowerCase()==n)??-1,ti=at('title'),au=at('author'),ex=at('exclusive shelf'),da=at('date read');
  if(ti>=0)return R.slice(1).filter(r=>ex<0||bar(r[ex])=='read').map(r=>[bar(r[ti]),au<0?'':bar(r[au]),...(da<0?[]:[/\b(?:19|20)\d\d\b/.exec(r[da])?.[0]||''])]); // a Goodreads export also lists books not read yet, and says when the others were
  const F=R.map(r=>r.map(bar).filter(Boolean)).filter(r=>r.length),num=F.length>1&&F.every(r=>r.length>1&&/^\d{1,3}[.)]?$/.test(r[0]));
  return F.map(r=>num?r.slice(1):r).map(r=>[r[0],r[1]||'']);
};
const parse=text=>{ // tabs mean a pasted spreadsheet, and any bars in it are strays; otherwise a bar divides title from author
  const L=text.split(/\r\n?|\n/).map(l=>l.replace(/^\s*(?:[-*•·–—]|\d{1,3}[.)])\s+/,'')).filter(l=>/[^\s|:-]/.test(l)),T=columns(L.filter(l=>/\S\s*\t\s*\S/.test(l)).map(l=>l.split('\t')));
  const head=L[0]?.includes('\t')&&L[0].split('\t').some(c=>bar(c).toLowerCase()=='title');let k=0;
  const got=[],seen=new Set;
  L.forEach((l,i)=>{
    if(head&&!i)return;
    let r;if(/\S\s*\t\s*\S/.test(l))r=T[k++];else{const[t,...a]=l.split('|').map(c=>clean(c,LONG)).filter(Boolean);r=[t,a.join(' ')]}
    const row=[clean(star(r?.[0]||''),LONG),clean(r?.[1],80)];
    if(row[0]&&!seen.has(key(row))){seen.add(key(row));got.push(row)}
  });
  return got;
};
const rows=t=>{const R=[[]];let c='',q=false;for(let i=0;i<t.length;i++){const k=t[i];if(q){if(k!='"')c+=k;else if(t[i+1]=='"'){c+='"';i++}else q=false}else if(k=='"'&&!c)q=true;else if(k==','){R.at(-1).push(c);c=''}else if(k=='\n'){R.at(-1).push(c);c='';R.push([])}else if(k!='\r')c+=k}R.at(-1).push(c);return R};
const fromCsv=t=>{const seen=new Set;return columns(rows(t.replace(/^\ufeff/,''))).filter(r=>r[0]&&!seen.has(key(r))&&seen.add(key(r)))};
const asText=b=>b.map(([t,a])=>a?t+' | '+a:t).join('\n');

/* ---- links ---- */
const b64=u=>{let s='';for(const c of u)s+=String.fromCharCode(c);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const un64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const pack=async s=>{
  const raw=new TextEncoder().encode(JSON.stringify([s.n,s.b.map(r=>r[1]?r:r[0]),s.o,...(s.p?[[s.p.by,s.p.c,Object.entries(s.p.w).map(([i,[z,m]])=>[+i,z,m]),s.p.x,+s.p.q]]:[])]));
  try{return'z'+b64(new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()))}catch{return'j'+b64(raw)}
};
const unpack=async c=>{
  if(c.length>6e4)return null;
  let u=un64(c.slice(1));
  if(c[0]=='z'){const r=new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),P=[];let n=0;for(;;){const{done,value}=await r.read();if(done)break;if((n+=value.length)>3e5)return null;P.push(value)}u=new Uint8Array(await new Blob(P).arrayBuffer())}
  const[n,b,o,p]=JSON.parse(new TextDecoder().decode(u));
  return proper({n,b,o,p:Array.isArray(p)?{by:p[0],c:p[1],x:p[3],q:p[4],w:Object.fromEntries((Array.isArray(p[2])?p[2]:[]).filter(Array.isArray).map(([i,z,m])=>[i,[z,m]]))}:null});
};
const relink=async()=>{const s=sh(),at=location.origin+location.pathname+'#s=';link='';if(!s)return;const c=await pack(s);if(s==sh())link=at+c}; // ready before the click, because Safari won't copy after a wait

/* ---- the shelf ---- */
const tone=(s,i,was)=>{const k=(i*3+(i/8|0))%TONES.length;return k==was?(k+3)%TONES.length:k};
const css=k=>{const[c,t,r]=TONES[k];return`--c:${c};--t:${t};--r:${r}`};
const say=([t,a],n)=>esc((n?'Number '+n+', ':'')+t+(a?', '+a:''));
const spine=(r,n,k)=>{
  const t=r[0],h=212,len=t.length,lines=len>52?3:len>25?2:1,f=Math.max(13,Math.min(19,(h-60)/(Math.ceil(len/lines)*.45)));
  const w=Math.max(31+hash(t)%19,f*lines*1.08+10);
  return`<li class="w"${n?` data-n="${n}"`:''} style="--b:${w.toFixed(0)}px;--g:${w.toFixed(0)}" aria-label="${say(r,n)}" title="${say(r)}"><div class="s" style="${css(k)};--h:${h-(hash(t)%5)*6}px;--f:${f.toFixed(1)}px"><span><em>${esc(t)}</em></span></div></li>`;
};
const face=(r,n,k)=>`<li class="w face" data-n="${n}" aria-label="${say(r,n)}"><div class="f" style="${css(k)};--fh:${phone()?158:236}px"><span class="board"><b>${esc(r[0])}</b><small>${esc(r[1])}</small></span></div></li>`;
const drawShelf=s=>{
  const rest=s.b.map((_,i)=>i).filter(i=>!s.o.includes(i));let was=-1,out='';
  s.o.forEach((i,n)=>{was=tone(s,i,was);out+=n<3?face(s.b[i],n+1,was):spine(s.b[i],n+1,was)});
  if(s.o.length&&rest.length)out+='<li class="w end"><span>Not ranked</span></li>';
  for(const i of rest){was=tone(s,i,was);out+=spine(s.b[i],0,was)}
  $('shelf').innerHTML=`<ul class="shelf all">${out}<li class="w fill" aria-hidden="true"></li></ul>`;fit();
};
const fit=()=>{ // shrink a title until it sits inside its spine, then widen the spine if it still doesn't
  for(const e of $('shelf').querySelectorAll('.board')){const t=e.firstChild;let f=parseFloat(getComputedStyle(t).fontSize);while(f>10&&e.scrollHeight>e.clientHeight)t.style.fontSize=(f-=1)+'px'}
  for(const e of $('shelf').querySelectorAll('.s em')){
    const s=e.closest('.s'),sp=e.parentNode;let f=parseFloat(s.style.getPropertyValue('--f'));
    const over=()=>e.offsetWidth>s.clientWidth-8||e.scrollHeight>sp.clientHeight;
    while(over()&&f>12)s.style.setProperty('--f',(f-=1)+'px');
    if(over()&&e.offsetWidth>s.clientWidth-8)s.parentNode.style.setProperty('--b',e.offsetWidth+12+'px');
  }
};
const drawRank=s=>{
  const n=s.o.length,name=([t,a])=>`<span><b>${esc(t)}</b><small>${esc(a)}</small></span>`,rest=s.b.map((_,i)=>i).filter(i=>!s.o.includes(i));
  $('shelf').innerHTML=`<div class="rk"><div><h2>Not ranked yet: ${rest.length}</h2><ul>${rest.map(i=>`<li><button class="main" data-add="${i}" aria-label="Make ${esc(s.b[i][0])} number ${n+1}">Make it number ${n+1}</button>${name(s.b[i])}</li>`).join('')}</ul></div>
<div><h2>Your order <small id="saved" aria-live="polite"></small></h2><ul>${s.o.map((i,k)=>`<li><input data-no="${i}" value="${k+1}" inputmode="numeric" aria-label="Number for ${esc(s.b[i][0])}">${name(s.b[i])}<span class="mv"><button data-mv="-1" data-of="${i}" aria-label="Move ${esc(s.b[i][0])} up"${k?'':' disabled'}>↑</button><button data-mv="1" data-of="${i}" aria-label="Move ${esc(s.b[i][0])} down"${k<n-1?'':' disabled'}>↓</button><button data-mv="0" data-of="${i}" aria-label="Take ${esc(s.b[i][0])} off the list">×</button></span></li>`).join('')||'<li>Nothing yet.</li>'}</ul></div></div>`;
};
const place=(i,to)=>{const s=sh();s.o=s.o.filter(x=>x!=i);if(to!=null)s.o.splice(Math.max(0,Math.min(s.o.length,to)),0,i);const ok=save();drawRank(s);$('saved').textContent=ok?'Saved':"This browser won't save it";relink()};
/* ---- a page to keep or send, made by shelf-page.js ---- */
const FONTS=new URL('../fonts/',document.querySelector('script[src*="shelf-page"]').src).href;
const opts=src=>({words:{...words,noname:title({})},home:location.origin+location.pathname,src}),page=src=>scShelf.page(sh(),opts(src)),near=f=>FONTS+f+'.woff2';
const size=()=>{const d=$('sheet').contentDocument;$('sheet').style.height=guest&&d?.body?d.documentElement.scrollHeight+'px':''};
let sheet='',soon;
const drawPage=again=>{ // after the first time only the words and colors change, so the preview keeps its place
  const h=page(near),d=$('sheet').contentDocument,m=again&&d?.querySelector('.ranked');
  if(m){const shut=d.querySelector('.tog')?.checked===false;d.documentElement.style.cssText=h.attr;m.outerHTML=h.body;if(shut&&d.querySelector('.tog'))d.querySelector('.tog').checked=false;size();return}
  URL.revokeObjectURL(sheet);$('sheet').src=sheet=URL.createObjectURL(new Blob([h.html],{type:'text/html'}));
};
$('sheet').onload=()=>{size();$('sheet').contentDocument?.fonts?.ready.then(size)};
const drawForm=s=>{
  $('by').value=s.p.by;$('lead').value=s.p.x;$('credit').checked=!s.p.q;
  $('colors').innerHTML=scShelf.COLORS.map((c,i)=>{const n=esc(words.colors.split('\n')[i]?.trim()||c[0]);return`<label title="${n}" style="--c:${c[1]};--d:${c[3]}"><input type="radio" name="color" value="${c[0]}" aria-label="${n}"${c[0]==s.p.c?' checked':''}><span></span></label>`}).join('');
  $('says').innerHTML=s.o.map((i,n)=>{const[z,m]=s.p.w[i]||['',''],t=esc(s.b[i][0]);return`<li><details${z||m||!n?' open':''}><summary>${n+1}. ${t}</summary><input data-of="${i}" data-at="0" maxlength="${SHORT}" value="${esc(z)}" placeholder="${esc(words.prize)}" aria-label="Prize for ${t}"><textarea data-of="${i}" data-at="1" maxlength="${NOTE}" rows="2" placeholder="${esc(words.note)}" aria-label="Note about ${t}">${esc(m)}</textarea></details></li>`}).join('');
};
const typed=()=>{clearTimeout(soon);soon=setTimeout(async()=>{if(view!='page')return;save();await relink();drawPage(true)},250)};
$('say').onsubmit=e=>e.preventDefault();
$('say').oninput=e=>{
  const p=sh().p,x=e.target,i=x.dataset.of;
  if(x==$('by'))p.by=clean(x.value,SHORT);
  else if(x==$('lead'))p.x=lines(x.value);
  else if(x==$('credit'))p.q=!x.checked;
  else if(x.name=='color')p.c=x.value;
  else if(i!=null){const v=p.w[i]||['',''];v[x.dataset.at]=x.dataset.at=='1'?lines(x.value):clean(x.value,SHORT);v[0]||v[1]?p.w[i]=v:delete p.w[i]}
  typed();
};
/* the B, I, U and Link buttons put tags in whichever box was used last. Ctrl+B, Ctrl+I and Ctrl+U do the same */
const box=e=>e.target.matches?.('#by,#lead,#says input,#says textarea')?e.target:null;
let last=null;
const type=(t,s,a,b)=>{ // typed in, so Ctrl+Z still works; then a to b is selected
  if(t.value.length-(t.selectionEnd-t.selectionStart)+s.length>t.maxLength)return;
  const was=t.selectionStart;t.focus();
  if(!document.execCommand('insertText',false,s)){t.setRangeText(s,t.selectionStart,t.selectionEnd,'end');t.dispatchEvent(new Event('input',{bubbles:true}))}
  t.setSelectionRange(was+a,was+b);
};
const tag=(t,f)=>{
  const s=t.value.slice(t.selectionStart,t.selectionEnd);
  if(f=='a'){
    const url=/^https?:\/\/\S+$/.test(s.trim())?s.trim():'';
    url?type(t,`<a href="${url}">link words</a>`,url.length+11,url.length+21):type(t,`<a href="https://">${s||'link words'}</a>`,9,17);return;
  }
  const m=new RegExp(`^<${f}>([^]*)</${f}>$`).exec(s),out=m?m[1]:`<${f}>${s}</${f}>`;
  s?type(t,out,0,out.length):type(t,out,f.length+2,f.length+2);
};
$('say').addEventListener('focusin',e=>{last=box(e)||last});
$('tags').onmousedown=e=>e.preventDefault(); // the box keeps its selection
$('tags').onclick=e=>{const f=e.target.closest('[data-f]')?.dataset.f;if(f)tag(last?.isConnected&&last.offsetParent?last:$('lead'),f)};
$('say').addEventListener('keydown',e=>{const k=e.key.toLowerCase(),t=box(e);if(t&&(e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&'biu'.includes(k)&&k){e.preventDefault();tag(t,k)}});
const give=(blob,ext)=>{const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=(title(sh()).normalize('NFC').replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')||'My-shelf')+ext;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),6e4)};
$('save').onclick=async()=>{const f=await scShelf.fonts(FONTS,page(near).html);give(new Blob([page(f).html],{type:'text/html'}),'.html')};
$('block').onclick=async()=>{$('pmsg').innerHTML=await copy(page(near).block,'')?word('copiedblock'):"This browser wouldn't copy it."}; // to go inside a page or post that already exists
// what the reader sees is what they get: with the page's "Show notes" switched off, the notes stay out of the pictures and the text
const shown=()=>{const s=sh(),off=$('sheet').contentDocument?.querySelector('.tog')?.checked===false;return off?{...s,p:{...s.p,w:Object.fromEntries(Object.entries(s.p.w).map(([i,[z]])=>[i,[z,'']]))}}:s};
$('text').onclick=async()=>{
  const t=scShelf.post(shown(),opts());let ok=true;
  try{await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([t.html],{type:'text/html'}),'text/plain':new Blob([t.text],{type:'text/plain'})})])}catch{ok=false}
  $('pmsg').textContent=ok?'Copied. Paste it into your post.':"This browser wouldn't copy it.";
};
$('pics').onclick=async()=>{
  const s=shown(),b=$('pics');b.disabled=true;$('pmsg').textContent='Making the pictures…';
  try{
    const L=await scShelf.pictures(s,opts(),await scShelf.fonts(FONTS,page(near).html));
    for(const x of L){give(x.blob,(L.length>1?`-${x.from}-${x.to}`:'')+'.png');await new Promise(y=>setTimeout(y,250))}
    $('pmsg').textContent=L.length>1?`${L.length} pictures saved. If only one arrived, your browser may be asking whether this site can download several files.`:'Picture saved.';
  }catch{$('pmsg').textContent="This browser couldn't make the pictures."}
  b.disabled=false;
};
$('print').onclick=()=>{$('sheet').contentWindow.focus();$('sheet').contentWindow.print()};
$('plink').onclick=async()=>{$('pmsg').innerHTML=link&&await copy(link,'')?word(link.length>8e3?'longlink':'copiedpage'):"This browser wouldn't copy it."};
$('done').onclick=()=>show('shelf');
$('page').onclick=()=>{const s=sh();if(!guest&&!s.p){s.p=paper({},new Map).p;save()}show(view=='page'?'shelf':'page')};

const draw=()=>{
  const s=view=='add'?null:sh(),ids=Object.keys(all);
  $('add').hidden=view!='add';$('shelf').hidden=!s||view=='page';$('act').hidden=!s;$('make').hidden=!s||view!='page';$('title').hidden=!!guest&&view=='page';$('tools').hidden=!s||!!guest;
  const named=s||(fresh?null:sh());$('title').innerHTML=named&&(named.n||view=='shelf')?esc(title(named)):word('heading');
  $('sub').innerHTML=!s?word('intro'):view=='rank'?word('ranking'):view=='page'&&!guest?word('page'):guest?word('guest'):`${s.b.length} ${s.b.length==1?'title':'titles'}`+(s.o.length?s.o.length<s.b.length?`, ${s.o.length} ranked`:', best first from the left':'. Not ranked yet');
  if(!s)return;
  $('pick').hidden=ids.length<2||view=='rank';$('pick').innerHTML=ids.map(i=>`<option value="${i}">${esc(title(all[i]))}</option>`).join('');$('pick').value=cur;
  $('rank').textContent=view=='rank'?'Done':'Rank this list';$('rank').setAttribute('aria-pressed',view=='rank');$('edit').hidden=view=='rank';
  $('act').hidden=view=='rank'||view=='page'&&!guest;$('say').hidden=$('pacts').hidden=!!guest;$('make').className=guest?'whole':'';
  $('page').hidden=guest?!s.p:!s.o.length;$('page').textContent=guest?view=='page'?'See it on the shelf':'See the page':s.p?'Go to your page':'Make it a page';$('mine').hidden=$('back').hidden=!guest;$('link').hidden=$('copy').hidden=$('new').hidden=$('del').hidden=!!guest;
  if(guest)$('back').textContent=ids.length?'Back to your shelves':'Make a shelf of your own';
  $('del').textContent='Delete this shelf';$('msg').textContent='';$('url').hidden=true;
  if(view=='page'){$('pmsg').textContent='';if(!guest)drawForm(s);relink().then(()=>view=='page'&&s==sh()&&drawPage())}
  else{view=='rank'?drawRank(s):drawShelf(s);relink()}
};
const show=v=>{view=v;draw();if($('title').getBoundingClientRect().top<60)$('title').scrollIntoView({block:'start'})};
const form=isNew=>{fresh=isNew;const s=isNew?null:sh();$('name').value=s?s.n:'';$('titles').value=s?asText(s.b):'';$('put').textContent=s?'Save the titles':'Put them on the shelf';$('cancel').hidden=!Object.keys(all).length;$('said').textContent='';lib=null;$('when').hidden=true;show('add')};

/* ---- buttons ---- */
const typo=(a,b)=>{ // is b the same title as a with a slip corrected? A different number means a different book
  a=a.toLowerCase();b=b.toLowerCase();if(a.replace(/\D/g,'')!=b.replace(/\D/g,''))return false;
  let D=[...Array(b.length+1).keys()];
  for(let i=1;i<=a.length;i++){const N=[i];for(let j=1;j<=b.length;j++)N[j]=Math.min(D[j]+1,N[j-1]+1,D[j-1]+(a[i-1]!=b[j-1]));D=N}
  return D[b.length]<=Math.max(a.length,b.length)/5;
};
$('add').onsubmit=e=>{
  e.preventDefault();const got=parse($('titles').value),b=got.slice(0,MAX),n=clean($('name').value,60);
  if(!b.length){$('said').innerHTML=word('empty');$('titles').focus();return}
  if(fresh)keep({n,b,o:[]});
  else{const s=sh(),now=b.map(key),same=([t])=>b.findIndex(r=>r[0].toLowerCase()==t.toLowerCase()),at=s.b.map(r=>{const k=now.indexOf(key(r));return k<0?same(r):k}),to=i=>at[i];s.b.forEach((r,i)=>{if(at[i]<0)at[i]=b.findIndex((x,k)=>!at.includes(k)&&typo(r[0],x[0]))});s.o=[...new Set(s.o.map(to).filter(i=>i>=0))];if(s.p)s.p.w=Object.fromEntries(Object.entries(s.p.w).map(([i,v])=>[to(+i),v]).filter(([i])=>i>=0));s.n=n;s.b=b;save()} // titles that are still there keep their place and their notes, even with a corrected author or a small fix to the title
  show(sh().o.length?'shelf':'rank');
  if(got.length>MAX)$('sub').insertAdjacentText('afterbegin',`A shelf holds ${MAX} titles, so the last ${got.length-MAX} were left off. `);
};
$('file').onclick=()=>$('pickfile').click();
$('pickfile').onchange=async()=>{
  const f=$('pickfile').files[0];$('pickfile').value='';if(!f)return;
  const t=f.size>5e6?null:await f.text();
  if(t==null||t.includes('\u0000')||/^(PK|%PDF)/.test(t)){$('said').innerHTML=word('notext');return}
  const L=/\.csv$/i.test(f.name)?fromCsv(t):null;
  lib=L?.some(r=>r[2])?L:null;$('when').hidden=!lib;
  if(lib){ // it says when each book was read, so offer one year at a time, starting with the latest that has a few books
    const n={};for(const r of lib)n[r[2]]=(n[r[2]]||0)+1;
    const Y=Object.keys(n).filter(Boolean).sort().reverse();
    $('year').innerHTML=Y.map(y=>`<option value="${y}">Read in ${y} (${n[y]})</option>`).join('')+(n['']?`<option value="none">Read, but no date (${n['']})</option>`:'')+`<option value="all">Everything read (${lib.length})</option>`;
    $('year').value=Y.find(y=>n[y]>4)||'all';pickYear();return;
  }
  $('titles').value=L?asText(L):t.trim();
  const n=parse($('titles').value).length;$('said').textContent=`${n} ${n==1?'title':'titles'} found. Take out any you don't want.`;
};
const pickYear=()=>{
  const y=$('year').value,L=lib.filter(r=>y=='all'||r[2]==(y=='none'?'':y)),n=$('name');
  $('titles').value=asText(L);
  if(!n.value||n.value==autoName)n.value=autoName=/^\d/.test(y)?'Read in '+y:''; // a name the reader typed stays
  $('said').textContent=`${L.length} of ${lib.length} titles. `+(L.length>MAX?`A shelf holds ${MAX}, so take some out${y=='all'?' or pick one year':''}.`:"Take out any you don't want.");
};
$('year').onchange=pickYear;
$('cancel').onclick=()=>show('shelf');
$('edit').onclick=()=>form(false);$('new').onclick=()=>form(true);
$('rank').onclick=()=>show(view=='rank'?'shelf':'rank');
$('pick').onchange=()=>{cur=$('pick').value;save();draw()};
const leave=()=>{guest=null;try{sessionStorage.removeItem(GUEST)}catch{}};
$('mine').onclick=()=>{const g=guest;leave();keep({n:g.n,b:g.b,o:[]});show('rank')};
$('back').onclick=()=>{leave();cur?show('shelf'):form(true)};
$('del').onclick=()=>{
  if($('del').textContent=='Delete this shelf'){$('del').textContent='Yes, delete it';$('msg').innerHTML=word('delete');return}
  delete all[cur];cur=Object.keys(all)[0]||null;save();cur?show('shelf'):form(true);
};
const copy=async(t,done)=>{try{await navigator.clipboard.writeText(t);$('msg').innerHTML=done;return true}catch{return false}};
$('link').onclick=async()=>{if(link&&!await copy(link,word('copied'))){$('url').hidden=false;$('url').value=link;$('url').select();$('msg').textContent='Copy the link from the box.'}};
$('copy').onclick=async()=>{
  const s=sh(),line=([t,a])=>t+(a?', '+a:''),rest=s.b.filter((_,i)=>!s.o.includes(i));
  const t=[title(s),...s.o.map((i,n)=>`${n+1}. ${line(s.b[i])}`),...(rest.length?[...(s.o.length?['','Not ranked']:[]),...rest.map(line)]:[])].join('\n');
  if(!await copy(t,'List copied.'))$('msg').textContent="This browser wouldn't copy it.";
};
$('shelf').addEventListener('click',e=>{
  const a=e.target.closest('[data-add]'),m=e.target.closest('[data-mv]');
  if(a){const n=[...document.querySelectorAll('[data-add]')].indexOf(a);place(+a.dataset.add,sh().o.length);[...document.querySelectorAll('[data-add]')][n]?.focus({preventScroll:true})}
  if(m){const i=+m.dataset.of,d=+m.dataset.mv;place(i,d?sh().o.indexOf(i)+d:null);document.querySelector(`[data-mv="${d}"][data-of="${i}"]:not(:disabled)`)?.focus()}
});
$('shelf').addEventListener('change',e=>{const i=e.target.dataset?.no;if(i==null)return;const n=parseInt(e.target.value,10);n>0?place(+i,n-1):drawRank(sh())});
let ww=innerWidth;addEventListener('resize',()=>{if(innerWidth!=ww){ww=innerWidth;if(view=='shelf')drawShelf(sh());if(view=='page')size()}});
document.fonts?.ready.then(fit);
addEventListener('hashchange',()=>{if(/^#s=/.test(location.hash))location.reload()}); // a shared link opened while this page is already up

const start=()=>cur?show('shelf'):form(true);
// one of Septimus's own lists, sent here by the button at /shelf/?publish. A copy that hasn't been touched since last time is opened again, not added twice
let own=null;try{own=proper(JSON.parse(sessionStorage.getItem('carr-picks')));sessionStorage.removeItem('carr-picks')}catch{}
let sent=window.scGuest;if(!sent)try{sent=sessionStorage.getItem(GUEST)}catch{}
if(own&&!window.scGuest){leave();const j=JSON.stringify(own),had=Object.keys(all).find(i=>JSON.stringify(all[i])==j);if(had){cur=had;save()}else keep(own);show('page')}
else if(sent)unpack(sent).catch(()=>null).then(g=>{if(g){guest=g;show(g.p&&g.o.length?'page':'shelf')}else{leave();start();$('sub').innerHTML=word('badlink')}});
else start();
}
