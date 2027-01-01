// The shelf page (/shelf/): the front page with every book on it, the games and the ranked lists.
// Books live in data/shelf.yaml, rankings in data/shelfranks.yaml, the front page's words in data/shelfhome.yaml.
{
const ALL=JSON.parse(document.getElementById('shelf-data').textContent),words=JSON.parse(document.getElementById('shelf-notes').textContent)||{};
const $=i=>document.getElementById(i),by=Object.fromEntries(ALL.map(b=>[b.id,b]));
const BOOKS=ALL.filter(b=>b.s!='essay');
const CATS=[['overall','Overall'],['new','New'],['contemporary','Contemporary'],['classics','Classics'],['nonfiction','Nonfiction'],['plays','Plays'],['booker','Booker 2026'],['essays','Septimus essays']];
const NAME=Object.fromEntries(CATS);
const{TONES,shuffle:shuf}=scShelf;
scShelf.tones(ALL);
const css=(b,k=b.tone)=>{const[c,t,r]=TONES[k];return`--c:${c};--t:${t};--r:${r}`};
const hash=s=>{let h=7;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h};
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
// Septimus's notes may use <b> <i> <em> <strong> <u>; any other tag shows as typed
const fmt=s=>esc(s).replace(/&#60;(\/?(?:b|i|em|strong|u))&#62;/gi,'<$1>');
const shop=b=>b.i&&!b.ns?'https://bookshop.org/book/'+b.i:'https://bookshop.org/search?keywords='+encodeURIComponent(b.t+' '+b.a.replace(/^on /,''));
const press=(box,at,v)=>box.querySelectorAll(`[${at}]`).forEach(x=>x.setAttribute('aria-pressed',x.getAttribute(at)==v));
const phone=()=>innerWidth<560;
const KEY='carr-shelf-1',HAND=8,HANDS=5,HELLO=$('title').textContent,LEVELS=[...document.querySelectorAll('.lvl')];
let view='home',cat='overall',yr='',show='read',when='',ord='rank',ranking=false,pin=null,hov=null,g=null,read=new Set,cart=[],tsort=null;
// ranked order for each list, from data/shelfranks.yaml
const ranks={};
for(const[c]of CATS)ranks[c]=ALL.filter(b=>b.r?.[c]).sort((a,b)=>a.r[c]-b.r[c]).map(b=>b.id);
// the lists show Septimus's order; a reader's own rankings stay in their browser
const OWNER=false;
let mine={};
const known=o=>(Array.isArray(o)?o:[]).filter(i=>by[i]);
try{const o=JSON.parse(localStorage.getItem(KEY)||'{}');read=new Set(known(o.read));cart=known(o.cart);for(const c in o.ranks||{})if(ranks[c]){mine[c]=known(o.ranks[c]);if(OWNER)ranks[c]=mine[c]}}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({read:[...read],cart,ranks:mine}))}catch{}};
const saveRank=()=>{save();const e=$('saved');if(e)e.textContent='Saved'};

/* ---- the game: five hands of eight spines, a wrapped pair between them ---- */
// the first hand of the day comes from shelf-daily.js, so the homepage strip shows the same eight
const today=()=>scShelf.today(ALL);
const deal=daily=>{ // five or six unread books in every eight; books not yet on sale stay out
  // wrapped pairs come from the same ranked list, so the page can tell whether the reader agrees; unranked books fill any gap
  const first=daily?today():[],free=new Set(shuf(BOOKS.filter(b=>sez(b)&&!first.includes(b))).map(b=>b.id)),ready=[];
  for(const[c]of CATS){const L=[...free].filter(i=>ranks[c].includes(i));while(L.length>1){const p=L.splice(0,2);p.forEach(i=>free.delete(i));ready.push(p)}}
  const pairs=shuf(ready).slice(0,HANDS-1),rest=[...free];
  while(pairs.length<HANDS-1)pairs.push(rest.splice(0,2));
  const used=new Set([...pairs.flat(),...first.map(b=>b.id)]),got=shuf(BOOKS.filter(b=>b.s=='read'&&!b.out&&!used.has(b.id))),not=shuf(BOOKS.filter(b=>b.s=='tbr'&&!b.out&&!used.has(b.id)));
  g={pairs,daily:!!daily,hands:Array.from({length:HANDS},(_,i)=>{if(daily&&!i)return first.map(b=>b.id);const n=5+(Math.random()*2|0);let H=[...not.splice(0,n),...got.splice(0,HAND-n)],k=40;do H=shuf(H);while(--k&&H.some((b,i)=>i&&b.tone==H[i-1].tone));return H.map(b=>b.id)}),step:0,shown:false,pick:null,you:0,him:0,draw:0};
};
// Septimus Sez uses any book he has read and summed up. The clue is his summary with the book's own title and author
// blacked out; a "blind" line in the data replaces it.
const sez=b=>b.s=='read'&&!!(b.bl||b.cap);
const clue=b=>{
  if(b.bl)return b.bl;
  const W=[b.t,...(b.t+' '+b.a).split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>3&&/^[\p{Lu}\p{N}]/u.test(w)&&!/^(what|when|where|which|with|without|this|that|they|your|from|into)$/i.test(w))].sort((a,c)=>c.length-a.length).map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
  return b.cap.replace(new RegExp('(^|[^\\p{L}\\p{N}])('+W.join('|')+')(?![\\p{L}\\p{N}])','gu'),'$1▇▇▇▇');
};
const wrapped=()=>g.step%2==1,hand=()=>g.hands[g.step>>1].map(i=>by[i]),pair=()=>g.pairs[g.step>>1].map(i=>by[i]),last=()=>g.step==2*(HANDS-1);
const tally=()=>{const H=hand();return{you:H.filter(b=>b.s=='tbr'&&read.has(b.id)).length,him:H.filter(b=>b.s=='read'&&!read.has(b.id)).length,both:H.filter(b=>b.s=='read'&&read.has(b.id)).length}};

/* ---- the front page: every book he owns, shelved by author like a library ---- */
const surname=b=>b.az||b.a.split(/ and | & /)[0].split(' ').pop();
const library=()=>[...BOOKS].sort((a,b)=>surname(a).localeCompare(surname(b),'en')||a.a.localeCompare(b.a,'en')||a.y-b.y);
// Games goes under the first row, Ranked Lists under the second, Your Shelf under the third. How many books make a row depends
// on the screen, so let them fall into rows first, then slip each level in where a row starts.
const levels=()=>{
  LEVELS.forEach(x=>x.remove());
  const foot=x=>x.offsetTop+x.offsetHeight,starts=[...$('shelf').querySelectorAll('.w')].filter((x,i,W)=>!i||foot(x)>foot(W[i-1])+9);
  LEVELS.forEach((x,i)=>starts[i+1]?starts[i+1].before(x):$('shelf').append(x));
};

/* ---- the lists ---- */
const any=s=>BOOKS.some(b=>b.s==s&&(cat=='overall'||b.k?.includes(cat))); // does this list have any books of that kind?
// "Read in 2026" and so on, from the dates he finished them; each list offers the years it has
const byYear=()=>view=='lists'&&(when||cat=='new'&&yr);
const readIn=b=>(b.d||'').slice(0,4);
const readYears=()=>cat=='essays'||cat=='booker'?[]:[...new Set(BOOKS.filter(b=>b.s=='read'&&b.d&&(cat=='overall'||b.k?.includes(cat))).map(readIn))].sort().reverse();
const tidy=()=>{if(show=='ref'&&!any('ref'))show='read';if(when&&(show!='read'||!readYears().includes(when)))when=''}; // drop a choice this list doesn't have
// Overall: a book not ranked there yet sits with its own list, in that list's order
const HOME=['new','contemporary','classics','nonfiction','plays'],home=b=>HOME.find(c=>b.k?.includes(c));
const spot=b=>{const c=home(b),i=ranks[c]?.indexOf(b.id)??-1;return HOME.indexOf(c)*1e3+(i<0?999:i)};
const list=(q=$('q').value.trim().toLowerCase())=>{
  const R=ranks[cat],es=cat=='essays';
  let L=es?ALL.filter(b=>b.s=='essay'):BOOKS.filter(b=>(cat=='overall'||b.k?.includes(cat))&&(show=='both'||b.s==show));
  if(cat=='new'&&yr)L=L.filter(b=>b.y==yr);
  if(when)L=L.filter(b=>readIn(b)==when);
  const of=byYear()?R.filter(i=>L.some(b=>b.id==i)):R; // one year on its own is numbered 1, 2, 3
  if(q)L=L.filter(b=>(b.t+' '+b.a).toLowerCase().includes(q));
  const no=b=>{const i=of.indexOf(b.id);return i<0?null:i+1};
  const cmp={rank:(a,b)=>(no(a)??999)-(no(b)??999)||(a.s>b.s?1:a.s<b.s?-1:0)||(cat=='overall'&&a.s=='read'?spot(a)-spot(b):0)||(b.d||'').localeCompare(a.d||'')||a.p-b.p,p:(a,b)=>a.p-b.p,d:(a,b)=>(b.d||'').localeCompare(a.d||'')||a.p-b.p,y:(a,b)=>a.y-b.y}[ranking?'rank':ord];
  return{L:L.sort(cmp),no,q};
};
/* At /shelf/?publish, each list with a ranking gets a "Make it a page" button. It opens the list in Your Shelf (/shelf/yours/),
   with Septimus's own order, notes and essay links filled in, to download, copy or print. Readers don't see the button. */
const PUBLISH=new URLSearchParams(location.search).has('publish');
const picks=()=>{
  const{L,no}=list(''),R=L.filter(b=>no(b)).sort((a,b)=>no(a)-no(b)),B=[...R,...L.filter(b=>!no(b)&&(b.s=='read'||b.s=='essay'))]; // the search box doesn't count
  const link=(b,w)=>`<a href="${new URL(b.u,$('publish').dataset.home)}">${w}</a>`;
  const note=b=>(b.s=='essay'?[b.a&&`<i>${b.a}</i>`,b.cap,link(b,'Read it')]:[b.cap,b.u&&'Essay: '+link(b,b.e)]).filter(Boolean).join('\n');
  return{n:$('title').textContent,b:B.map(b=>[b.t,b.s=='essay'?'':b.a]),o:R.map((_,i)=>i),p:{by:'Septimus Carr',x:'',w:Object.fromEntries(R.map((b,i)=>[i,['',note(b)]]))}};
};
const board=b=>`<span class="board" data-board="${b.id}">${b.h?`<img src="${b.h}" alt="">`:''}<b>${esc(b.t)}</b><small>${esc(b.a)}</small></span>`;
const front=b=>(look(b),b.c?`<img class="cv" src="${b.c}" alt="">`:board(b));
/* Covers. A jpg in the data always wins. Without one, ask Open Library: by ISBN first, then by title and author.
   If neither has it, the drawn board stays. Books are looked up only when they are about to be shown. */
const OL='https://covers.openlibrary.org/b/',asked=new Set;
const tryImg=u=>new Promise(ok=>{const i=new Image;i.onload=()=>ok(i.naturalWidth>9?u:null);i.onerror=()=>ok(null);i.src=u});
const plain=t=>t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g,'').replace(/^(the|a|an) /,'').trim();
const byTitle=async b=>{
  const q=new URLSearchParams({title:b.t,author:b.a.replace(/^on /,'').split(/ and | & /)[0],fields:'title,cover_i',limit:'5'});
  const r=await fetch('https://openlibrary.org/search.json?'+q),j=await r.json(),want=plain(b.t);
  const d=(j.docs||[]).find(d=>d.cover_i&&(plain(d.title||'')==want||plain(d.title||'').startsWith(want+' ')));
  return d?tryImg(OL+'id/'+(+d.cover_i)+'-L.jpg?default=false'):null;
};
const look=async b=>{
  if(b.c||b.s=='essay'||asked.has(b.id))return;asked.add(b.id);
  let u=null;
  try{if(b.i)u=await tryImg(OL+'isbn/'+b.i+'-L.jpg?default=false');if(!u)u=await byTitle(b)}catch{}
  if(!u)return;b.c=u;
  document.querySelectorAll(`[data-board="${b.id}"]`).forEach(x=>x.outerHTML=`<img class="cv" src="${u}" alt="">`);
  if(docked()==b.id)drawDock();if(hov==b.id)drawPeek();if(cart.includes(b.id))drawCart();
};
const spine=(b,big,n,rib,k)=>{
  const essay=b.s=='essay',h=big?(phone()?196:276):essay?212:196,len=b.t.length,lines=len>52?3:len>25?2:1;
  const base=essay?30+b.p*.004:big?30+b.p*.085:24+b.p*.045,f=Math.max(big?14:essay?13:12,Math.min(big?30:19,(h-60)/(Math.ceil(len/lines)*.45)));
  const small=big&&phone(),w=Math.max(base*(small?.62:1),f*lines*1.08+(small?6:10)),vh=h-(hash(b.t)%5)*(big?9:6),on=big&&read.has(b.id);
  return`<div class="w"${n?` data-n="${n}"`:''} style="--b:${w.toFixed(0)}px;--g:${w.toFixed(0)}"><button class="s${pin==b.id&&!(view=='play'&&!g.shown)?' pin':''}" data-id="${b.id}"${big?` aria-pressed="${on}"`:''} aria-label="${esc((n?'Number '+n+', ':'')+b.t+(essay?'':', '+b.a)+(rib?', Septimus has read it':''))}" style="${css(b,k)};--h:${vh}px;--f:${f.toFixed(1)}px"><span><em>${esc(b.t)}</em></span></button>${rib?'<i></i>':''}</div>`;
};
const face=(b,n)=>`<div class="w face"${n?` data-n="${n}"`:''}><button class="f${pin==b.id?' pin':''}" data-id="${b.id}" aria-label="${n?`Number ${n}, `:''}${esc(b.t+', '+b.a)}" style="${css(b)};--fh:${phone()?158:236}px">${front(b)}</button></div>`;
const myOrder=()=>OWNER?ranks[cat]:mine[cat]||[];
const rankRows=()=>{
  const R=myOrder(),rest=list().L.filter(b=>!R.includes(b.id)),name=b=>`<span><b>${esc(b.t)}</b><small>${esc(b.s=='essay'?'':b.a)}</small></span>`;
  const at=b=>{const c=home(b),n=cat=='overall'?ranks[c].indexOf(b.id)+1:0;return n?` <em>${n} in ${NAME[c]}</em>`:''};
  const row=b=>`<li><button class="main" data-add="${b.id}" aria-label="Make ${esc(b.t)} number ${R.length+1}">Make it number ${R.length+1}</button>${name(b).replace('</small>',at(b)+'</small>')}</li>`;
  const groups=cat=='overall'?HOME.map(c=>[c,rest.filter(b=>home(b)==c)]).filter(x=>x[1].length):[];
  // Septimus can build Overall from the top five rows: the best book left on each list
  const next=OWNER&&groups.length>1?`<li class="hd">Next up from each list</li>`+groups.map(x=>row(x[1].shift())).join(''):'';
  return`<div><h2>Not ranked yet: ${rest.length}</h2><ul>${cat=='overall'?next+groups.filter(x=>x[1].length).map(([c,L])=>`<li class="hd">${NAME[c]}</li>`+L.map(row).join('')).join(''):rest.map(row).join('')}</ul></div>
<div><h2>Your order <small id="saved" aria-live="polite"></small></h2><ul>${R.map((i,n)=>`<li><input data-no="${i}" value="${n+1}" inputmode="numeric" aria-label="Number for ${esc(by[i].t)}">${name(by[i])}<span class="mv"><button data-mv="-1" data-of="${i}" aria-label="Move ${esc(by[i].t)} up"${n?'':' disabled'}>↑</button><button data-mv="1" data-of="${i}" aria-label="Move ${esc(by[i].t)} down"${n<R.length-1?'':' disabled'}>↓</button><button data-mv="0" data-of="${i}" aria-label="Take ${esc(by[i].t)} off the list">×</button></span></li>`).join('')||'<li>Nothing yet.</li>'}</ul></div>`;
};
const place=(i,to)=>{const R=myOrder().filter(x=>x!=i);if(to!=null)R.splice(Math.max(0,Math.min(R.length,to)),0,i);mine[cat]=R;if(OWNER)ranks[cat]=R;drawShelf();saveRank()};
const drawShelf=()=>{
  const el=$('shelf'),lists=view=='lists',home=view=='home';
  el.className='shelf'+(lists||home?' all':wrapped()?' wrap':'');
  if(home){let k=-1;el.innerHTML=library().map(b=>spine(b,false,0,false,k=b.tone==k?(k+3)%TONES.length:b.tone)).join('')+'<div class="w fill"></div>';fit();levels();return}
  if(lists&&ranking){el.className='rk';el.innerHTML=rankRows();return}
  if(lists){
    const{L,no,q}=list(),byRank=ord=='rank',mixed=show=='both'&&!byRank&&cat!='essays';let out='',was='',k=-1;
    for(const b of L){
      const n=no(b),byList=byRank&&cat=='overall'&&b.s=='read',grp=n?'ranked':byList?home(b):b.s;
      if(byRank&&grp!=was&&(was||byList&&!n))out+=`<div class="w end"><span>${{tbr:'Still unread',ref:'Read what he needed'}[grp]||byList&&NAME[grp]||'Not ranked'}</span></div>`;
      was=grp;
      out+=b.s!='essay'&&(L.length<7||byRank&&!q&&n&&n<4)?face(b,n):(k=b.tone==k?(k+3)%TONES.length:b.tone,spine(b,false,n,mixed&&b.s=='read',k));
    }
    if(out)out+='<div class="w fill"></div>';
    el.innerHTML=out||`<p class="empty">WHERE DID SEPTIMUS'S BOOKS GO?! YOU STOLE THEM, DIDN'T YOU?</p>`;
  }else if(wrapped()){
    el.innerHTML=pair().map(b=>`<div class="w"><button class="g${g.pick?' open':''}${pin==b.id?' pin':''}" data-id="${b.id}" aria-label="${g.pick?esc(b.t+', '+b.a):'Wrapped book: '+esc(clue(b).replace(/▇+/g,'blank'))}"><span class="f" style="${css(b)}">${front(b)}</span><span class="paper"${g.pick?' aria-hidden="true"':''}><q class="${clue(b).length>110?'l':''}">${esc(clue(b))}</q></span></button></div>`).join('');
  }else el.innerHTML=hand().map(b=>spine(b,true,0,g.shown&&b.s=='read')).join('');
  fit();
};
const fit=()=>{ // shrink a title until it sits inside its spine, then widen the spine if it still doesn't
  for(const e of $('shelf').querySelectorAll('.s em')){
    const s=e.closest('.s'),sp=e.parentNode,big=view=='play';let f=parseFloat(s.style.getPropertyValue('--f'));
    const over=()=>e.offsetWidth>s.clientWidth-8||e.scrollHeight>sp.clientHeight;
    while(over()&&f>(big?14:12))s.style.setProperty('--f',(f-=1)+'px');
    if(over()&&e.offsetWidth>s.clientWidth-8&&(!big||!phone()))s.parentNode.style.setProperty('--b',e.offsetWidth+12+'px');
  }
};
document.fonts?.ready.then(()=>{fit();if(view=='home')levels()});

/* ---- words around the shelf ---- */
const text=()=>{
  const lists=view=='lists',home=view=='home',es=cat=='essays';
  for(const v of['home','play','lists'])view==v?$('tab-'+v).setAttribute('aria-current','page'):$('tab-'+v).removeAttribute('aria-current');
  $('home').hidden=!home;$('sub').hidden=home;$('score').hidden=view!='play'||wrapped();$('step').hidden=$('act').hidden=view!='play';$('tools').hidden=$('filters').hidden=!lists;
  $('which').hidden=!lists;$('title').classList.toggle('unseen',lists); // on the lists, the list picker is the heading; the words stay for screen readers
  if(home){$('title').textContent=HELLO;return}
  if(lists){
    $('title').textContent=NAME[cat]+(cat=='new'&&yr?' in '+yr:'')+(when?', read in '+when:'');
    $('years').hidden=cat!='new'||ranking;$('shows').hidden=es||cat=='booker'||ranking;$('ord').hidden=$('q').hidden=$('as-table').hidden=ranking;
    $('cats').value=cat;$('years').value=yr;
    const opts=[['read','Read'],...readYears().map(y=>['r'+y,'Read in '+y]),...(any('ref')?[['ref','Read what he needed']]:[]),['tbr','Still unread'],['both','Everything']].map(([v,n])=>`<option value="${v}">${n}</option>`).join('');
    if($('shows').dataset.o!=opts){$('shows').innerHTML=opts;$('shows').dataset.o=opts}
    $('shows').value=when?'r'+when:show;$('ord').value=ord;
    const n=list().L.length,r=ranks[cat].length;
    $('sub').textContent=ranking?"To rank these books, simply click the adjacent gold buttons next to the titles in your order of preference. Rank as few or as many as you wish. There are arrows to move books up and down your list. Or you can type a new number. The list is saved by default; This is not Calvinism.":`${n} ${es?'essays':n==1?'title':'titles'}`+(when?' read in '+when:'')+(r||show=='tbr'||show=='ref'?'':cat=='overall'?'. Not ranked overall yet, so sorted by list':'. Not ranked yet, so newest first');
    $('rank').textContent=ranking?'Done':'Rank this list';$('rank').setAttribute('aria-pressed',ranking);
    $('publish').hidden=!PUBLISH||ranking||!r;
    return;
  }
  $('s-you').textContent=g.you;$('s-him').textContent=g.him;$('s-draw').textContent=g.draw;
  $('go').hidden=false;$('msg').textContent='';
  // each round is two named games; the last round is the first game only
  const round=(g.step>>1)+1,after=round+1==HANDS?'the final round':'Round '+(round+1);
  $('step').innerHTML=last()?'<b>Final round</b> Compare Bookshelves':`<b>Round ${round} of ${HANDS}</b> `+(wrapped()?'Game 2: Septimus Sez':'Game 1: Compare Bookshelves');
  if(wrapped()){
    $('title').innerHTML='Do you agree with Septimus? Or do you like <i>good</i> books?';
    $('sub').textContent=g.pick?'Unwrapped.':'Septimus Sez: Based on his say-so, tap which you like best.';
    $('go').textContent=(g.pick?'Next: ':'Skip to ')+after;
    if(g.pick){
      const b=by[g.pick],o=pair().find(x=>x.id!=g.pick),c=CATS.map(x=>x[0]).find(c=>ranks[c].includes(b.id)&&ranks[c].includes(o.id)),at=x=>ranks[c].indexOf(x.id)+1;
      $('msg').innerHTML=c?`<b>${at(b)<at(o)?'Immaculate taste. We agree!':"Oh! You didn't say 'Septimus Sez'!"}</b>Septimus ranked it number ${at(b)} in ${NAME[c]}. The other was number ${at(o)}.`:`<b>${esc(b.t)}</b>The other was ${esc(o.t)}, by ${esc(o.a)}.`;
    }
    return;
  }
  $('title').textContent="Let's compare bookshelves!";
  $('sub').innerHTML=g.shown?'If Septimus has read it, he wins an Oscar!, er, gold ribbon.':g.step?"Click the spines of the ones you've read.":"Septimus owns all of these books. Some he's read, and some continue to haunt him in his sleep. Click the spines of the ones you've read, and let's see which of us is well read and which will continue to flagellate himself for wasting valuable childhood reading time on <i>Groo the Wanderer</i> comics.";
  if(!g.shown&&!g.step&&g.daily)$('msg').textContent="Today's eight books.";
  $('go').textContent=!g.shown?'Reveal':last()?'Deal again':'Next game: Septimus Sez';
  if(!g.shown)return;
  const t=tally(),w=t.you>t.him?`Your round, ${t.you} to ${t.him}.`:t.you<t.him?`Septimus takes it, ${t.him} to ${t.you}.`:`A draw, ${t.you} each.`;
  const end=last()?(g.you>g.him?' You LITERALLY beat Septimus at his own game. Rude!':g.you<g.him?' Septimus triumphs! He makes crowd roaring noises with his mouth!':' The game is tied. Would you rather play Global Thermonuclear War?'):'';
  $('msg').innerHTML=`<b>${w}${end}</b>`+[t.you+" you've read and he hasn't",t.him+" he's read and you haven't",t.both?t.both+' you share':''].filter(Boolean).join('; ')+'.';
};
const status=b=>{
  const o=b.out?`Out ${b.out}`:'';
  if(b.s=='essay')return'Published '+new Date(b.d+'T12:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});
  return(b.s=='ref'?'Septimus read what he needed'+(b.m?' in '+b.m:''):b.s=='read'?(b.m?`Septimus read it in ${b.m}`:'Septimus has read it'):b.at?`Septimus has started it: page ${b.at}`:"On Septimus's unread pile")+(o?`. ${o}`:'');
};
const long=b=>b.np?'':b.p.toLocaleString()+(b.s=='essay'?' words':' pages');
const placed=b=>(byYear()&&list().no(b)?`Number ${list().no(b)} in ${$('title').textContent}. `:'')+CATS.filter(([c])=>ranks[c].includes(b.id)).map(([c,n])=>`Number ${ranks[c].indexOf(b.id)+1} in ${n}`).join('. ');
// Point at a spine to see its cover and author, on the front page and in Game 1 before the reveal. The game must not hint at
// whether Septimus has read the book, so no essay, no picture and no dates there. After the reveal the panel under the shelf
// takes over. On the ranked lists, pointing at a book does nothing; a click opens the panel.
const drawPeek=()=>{
  const b=by[hov],P=$('peek'),s=b&&$('shelf').querySelector(`[data-id="${b.id}"]`);P.hidden=!s||!(view=='home'||view=='play'&&!wrapped()&&!g.shown);if(P.hidden)return;
  P.innerHTML=(b.c?`<img class="cv" src="${b.c}" alt="">`:`<span class="blank" data-board="${b.id}" style="${css(b)}">${esc(b.t)}</span>`)+`<span><b>${esc(b.t)}</b>${esc(b.a)}${view=='home'&&b.u&&b.s!='tbr'?`<small>Essay: ${esc(b.e)}</small>`:''}</span>`;look(b);
  putPeek(s);const i=P.querySelector('img');if(i&&!i.complete)i.onload=()=>{if(hov==b.id&&s.isConnected)putPeek(s)}; // a cover that arrives late makes the card wider
};
const putPeek=s=>{
  const P=$('peek'),r=s.getBoundingClientRect(),o=P.parentNode.getBoundingClientRect(),w=P.offsetWidth,h=P.offsetHeight,edge=8;
  P.style.left=Math.max(edge,Math.min(o.width-w-edge,r.left-o.left+r.width/2-w/2))+'px';
  P.style.top=(r.top-h-10>60?r.top-h-10:r.bottom+22)-o.top+'px'; // above the spine, or below it when the menu bar is in the way
};
// The panel. In the games it follows the pointer after a reveal; on the front page and the lists it opens only when a book is clicked.
const docked=()=>view=='play'?hov||pin:pin;
const drawDock=()=>{
  const b=by[docked()],game=view=='play',ok=b&&(!game||(wrapped()?g.pick:g.shown)),D=$('dock');D.hidden=!ok||ranking;if(!ok)return;
  D.classList.toggle('fix',!game);$('d-x').hidden=game;
  look(b);const alt=esc(b.t),es=b.s=='essay',pl=placed(b);
  $('d-pics').innerHTML=(b.h?`<img class="hero" src="${b.h}" alt="Essay image for ${alt}">`:'')+(b.c?`<img class="cov" src="${b.c}" alt="Cover of ${alt}">`:'')||`<div class="blank" style="${css(b)}">${alt}</div>`;
  $('d-text').innerHTML=`<h2>${alt}</h2><p>${esc(b.a)}${es?'':', '+b.y+(b.tr?'. Translated by '+esc(b.tr):'')}. ${long(b)}</p>`.replace(/([?!.])\. /,'$1 ')+`<p class="st">${esc(status(b)+(pl?'. '+pl:''))}</p>`+(b.cap?`<p class="cap${es?' mine':''}"${es?' tabindex="0"':''}>${es?fmt(b.cap):esc(b.cap)}</p>`:'')+(b.u&&!es?`<p><a href="${b.u}" target="_blank" rel="noopener">${b.s=='tbr'?'Same author':'Essay'}: ${esc(b.e)}</a></p>`:'');
  $('d-do').innerHTML=es?`<a href="${b.u}" target="_blank" rel="noopener">Read the essay</a>`:`<button class="main" data-cart="${b.id}">${cart.includes(b.id)?'Remove from cart':'Add to cart'}</button>`+(view=='lists'&&!b.out?`<button data-read="${b.id}" aria-pressed="${read.has(b.id)}">I've read it</button>`:'')+`<a href="${esc(shop(b))}" target="_blank" rel="noopener">Bookshop.org</a>`;
};
const drawCart=()=>{
  const L=cart.map(i=>by[i]),p=L.reduce((n,b)=>n+b.p,0);L.forEach(look);
  $('c-h').textContent=L.length?`Your cart: ${L.length} ${L.length==1?'book':'books'}, ${p.toLocaleString()} pages`:'Your cart';
  $('tab-cart').textContent='Cart: '+L.length;$('c-n').hidden=!!L.length;$('copy').hidden=!L.length;
  $('c-l').innerHTML=L.map(b=>`<li><div>${b.c?`<img src="${b.c}" alt="">`:`<u style="${css(b)}"></u>`}</div><div><b>${esc(b.t)}</b><small>${esc(b.a)}. ${{read:'Read by Septimus',ref:'Septimus read what he needed'}[b.s]||'Not yet read by Septimus'}${b.out?'. Out '+b.out:''}</small></div><a href="${esc(shop(b))}" target="_blank" rel="noopener">Bookshop.org</a><button data-cart="${b.id}" aria-label="Remove ${esc(b.t)}">Remove</button></li>`).join('');
};
const drawTable=()=>{
  const{L,no}=list();let R=[...L];
  if(tsort){const[k,d]=tsort,v=b=>k=='rank'?no(b)??999:k=='t'?b.t.replace(/^(The|A|An) /,''):b[k];R.sort((a,b)=>(v(a)>v(b)?1:v(a)<v(b)?-1:0)*d)}
  $('t-h').textContent=$('title').textContent;
  $('t-b').innerHTML=R.map(b=>`<tr><td class="num">${no(b)??''}</td><td><b>${esc(b.t)}</b>${esc(b.a)}${b.cap?`<br><i class="cap">${b.s=='essay'?fmt(b.cap):esc(b.cap)}</i>`:''}${b.u&&b.s!='tbr'?`<br><a href="${b.u}" target="_blank" rel="noopener">${b.s=='essay'?'Read it':'Essay: '+esc(b.e)}</a>`:''}</td><td class="num">${b.y}</td><td class="num">${long(b)}</td><td>${esc(status(b))}</td><td>${b.s=='essay'?'':`<button data-cart="${b.id}">${cart.includes(b.id)?'In cart':'Add to cart'}</button>`}</td></tr>`).join('');
};
const all=()=>{tidy();text();drawNote();drawShelf();drawDock();drawPeek();drawCart();if(view=='play'&&!wrapped())hand().forEach(look)};
const best=()=>{const H=hand();return(H.find(b=>b.h&&b.c)||H.find(b=>b.h||b.c)||H[0]).id};
const firstPin=()=>{tidy();pin=view!='play'?null:wrapped()?g.pick:g.shown?best():null;hov=null};

/* ---- notes above each list and at the foot of the page, from data/shelfnotes.yaml; blank ones stay hidden ---- */
const slotNow=()=>view!='lists'?view:show=='ref'?'needed':show=='tbr'&&cat!='essays'&&cat!='booker'?'tbr':cat;
// "ranked" shows on every ranked list, but only while the books really do run best first from the left
const rankedNote=()=>words.ranked&&!words[cat]&&view=='lists'&&cat!='essays'&&(show=='read'||show=='both')&&ord=='rank'&&ranks[cat].length?`<p>${fmt(words.ranked)}</p>`:'';
const drawNote=()=>{const put=(el,k)=>{el.innerHTML=k!='about'&&ranking?'':(el.id=='note'?rankedNote():'')+(words[k]?`<p>${fmt(words[k])}</p>`:'');el.hidden=!el.innerHTML};put($('note'),slotNow());put($('about'),'about');$('foot').hidden=!words.about};

$('cats').innerHTML=CATS.map(([c,n])=>`<option value="${c}">${n}</option>`).join('');
$('shelf').addEventListener('click',e=>{
  const s=e.target.closest('[data-id]');if(!s)return;const id=s.dataset.id;
  if(view=='play'&&wrapped()&&!g.pick){
    g.pick=pin=id; // unwraps it; the cart is only ever filled by the Add to cart button
    $('shelf').querySelectorAll('.g').forEach(x=>{x.classList.add('open');x.classList.toggle('pin',x==s)});text();drawDock();drawCart();return}
  if(view=='play'&&!wrapped()&&!g.shown){read.has(id)?read.delete(id):read.add(id);s.setAttribute('aria-pressed',read.has(id));save();if(!mouse){hov=read.has(id)?id:null;drawPeek()}return}
  pin=id;hov=null;$('shelf').querySelectorAll('.pin').forEach(x=>x.classList.remove('pin'));s.classList.add('pin');drawDock();
});
const over=(e,ok)=>{const s=e.target.closest('[data-id]');if(view!='lists'&&s&&ok(s)&&s.dataset.id!=hov){hov=s.dataset.id;if(view=='play')drawDock();drawPeek()}};
let mouse=true;addEventListener('pointerdown',e=>{mouse=e.pointerType=='mouse';if(!mouse&&!e.target.closest('#shelf')&&!$('peek').hidden){hov=null;drawPeek()}},true); // no hover on a phone: a tap shows the card, a tap elsewhere puts it away
$('shelf').addEventListener('pointerover',e=>{if(hov&&e.target.closest('.lvl')){hov=null;drawPeek()}over(e,()=>e.pointerType=='mouse')});
$('shelf').addEventListener('focusin',e=>over(e,s=>s.matches(':focus-visible')));
$('shelf').addEventListener('pointerleave',e=>{if(hov&&e.pointerType=='mouse'){if(view=='play'){pin??=hov;hov=null;drawDock()}hov=null;drawPeek()}});
$('shelf').addEventListener('focusout',()=>{if(!$('peek').hidden){hov=null;drawPeek()}});
addEventListener('keydown',e=>{if(e.key=='Escape')$('peek').hidden=true});
$('go').onclick=()=>{
  const next=wrapped()||g.shown; // moving to another game, so bring its heading back into view
  if(!wrapped()&&!g.shown){g.shown=true;const t=tally();t.you>t.him?g.you++:t.you<t.him?g.him++:g.draw++}
  else if(last())deal();else{g.step++;g.shown=false;g.pick=null}
  firstPin();all();
  if(next&&$('step').getBoundingClientRect().top<60)$('step').scrollIntoView({block:'start'});
};
const go=(v,c)=>{const was=view;view=v;ranking=ranking&&v=='lists'&&!!c;if(ranking)yr='';if(c)cat=c;firstPin();all();mark(v!=was)};
// The address says what is showing: nothing after /shelf/ for the front page, #play, or a list (#contemporary-2026 opens that list on that year).
// Going from one part of the shelf to another is a step the browser's Back button can undo; changing lists isn't.
const mark=step=>{const h=view=='home'?'':view=='play'?'#play':'#'+cat+(when?'-'+when:'');if(location.hash!=h)try{history[step?'pushState':'replaceState'](null,'',h||location.pathname+location.search)}catch{}};
const land=h=>{try{h=decodeURIComponent(h)}catch{}const m=/^([a-z]+)-(\d{4})$/.exec(h);when='';if(m&&NAME[m[1]]){h=m[1];when=m[2];show='read';yr=''}if(h=='play')view='play';if(NAME[h]){view='lists';cat=h}const b=by[h],hit=b&&b.s!='essay';if(hit){view='lists';cat=b.k[0];show=b.s;yr=''}firstPin();if(hit)pin=h;return!!hit||!!NAME[h]};
const route=()=>{const h=location.hash.slice(1);if(!h){if(view!='home')go('home')}else if(h=='cart')toCart();else if(NAME[h]){if(view!='lists'||cat!=h||when){when='';go('lists',h)}}else if(h=='play'){if(view!='play')go('play')}else if(land(h))all()};
addEventListener('hashchange',route);
const toCart=how=>$('cart').scrollIntoView({behavior:how||(matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth')});
// the menu and the links in the welcome: no reload, so the game, the list and ?publish stay as they were
$('sc-shelf').addEventListener('click',e=>{
  const a=e.target.closest('a[data-go]');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();if(a.dataset.go=='cart')return toCart();
  go(a.dataset.go);const top=$('tab-home').closest('.head');if(top.getBoundingClientRect().top<0)top.scrollIntoView();
});
const refresh=()=>{firstPin();all()};
$('cats').onchange=()=>{const c=$('cats').value;$('q').value='';if(c=='booker'||c=='essays'||ranking){show='read';when=''}go('lists',c)};
$('years').onchange=()=>{yr=$('years').value;if(yr=='2027'&&show=='read'&&!when)show='both';refresh()};
$('shows').onchange=()=>{const v=$('shows').value;when=/^r\d/.test(v)?v.slice(1):'';show=when?'read':v;refresh();mark()};
$('ord').onchange=()=>{ord=$('ord').value;refresh()};
$('q').oninput=()=>{hov=null;text();drawShelf()};
$('rank').onclick=()=>{ranking=!ranking;if(ranking){show='read';yr=when='';$('q').value=''}firstPin();all();mark()};
$('publish').onclick=()=>{sessionStorage.setItem('carr-picks',JSON.stringify(picks()));location.href=$('tab-yours').href};
$('d-x').onclick=()=>{pin=hov=null;drawShelf();drawDock()};
$('as-table').onclick=()=>{tsort=null;drawTable();$('dlg').showModal()};
$('t-x').onclick=()=>$('dlg').close();
$('dlg').addEventListener('click',e=>{if(e.target==$('dlg'))$('dlg').close();const t=e.target.closest('[data-t]');if(t){const k=t.dataset.t;tsort=[k,tsort?.[0]==k?-tsort[1]:1];drawTable()}});
document.addEventListener('click',e=>{
  const c=e.target.closest('[data-cart]'),r=e.target.closest('[data-read]'),m=e.target.closest('[data-mv]');
  if(c){const i=c.dataset.cart;cart=cart.includes(i)?cart.filter(x=>x!=i):[...cart,i];save();drawDock();drawCart();if($('dlg').open)drawTable()}
  if(r){const i=r.dataset.read;read.has(i)?read.delete(i):read.add(i);save();drawDock()}
  if(m){const i=m.dataset.of,d=+m.dataset.mv;place(i,d?myOrder().indexOf(i)+d:null);document.querySelector(`[data-mv="${d}"][data-of="${i}"]:not(:disabled)`)?.focus()}
  const a=e.target.closest('[data-add]');if(a){const n=[...document.querySelectorAll('[data-add]')].indexOf(a);place(a.dataset.add,myOrder().length);[...document.querySelectorAll('[data-add]')][n]?.focus({preventScroll:true})}
});
$('shelf').addEventListener('change',e=>{const i=e.target.dataset?.no;if(!i)return;const n=parseInt(e.target.value,10);n>0?place(i,n-1):drawShelf()});
$('copy').onclick=async()=>{const t=cart.map(i=>by[i]).map(b=>`${b.t}, ${b.a}: ${shop(b)}`).join('\n');try{await navigator.clipboard.writeText(t);$('copy').textContent='Copied'}catch{$('copy').textContent="Couldn't copy"}setTimeout(()=>$('copy').textContent='Copy the list',1800)};
let ww=innerWidth;addEventListener('resize',()=>{if(innerWidth!=ww){ww=innerWidth;drawShelf()}});
deal(true);
land(location.hash.slice(1));
all();
if(location.hash=='#cart'){toCart('auto');document.fonts?.ready.then(()=>toCart('auto'))} // from the menu on Your Shelf
}
