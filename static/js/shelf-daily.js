// Shared by the shelf page and the homepage strip: spine colours, and the eight books of the day.
// The day's eight are picked from the visitor's own date, so everyone sees the same books on the same day.
window.scShelf=(()=>{
const TONES=[['#6B1F2A','#F6E3D3','#C99A6A'],['#22463C','#E6EFE2','#B79A5A'],['#243A5E','#E4EAF4','#B8A06A'],['#8A5A1C','#FFF1D8','#E7C98B'],['#6A3F80','#F1E6F6','#CFB27A'],['#444B55','#EEF0F2','#B9BEC6'],['#E6DAC2','#33241A','#8A6A3A'],['#A14A2C','#FCEADD','#E9B98F']],HAND=8;
const tones=A=>[...A].sort((a,b)=>a.p-b.p).forEach((b,i)=>b.tone=(i*3+(i/8|0))%TONES.length);
const shuffle=(a,rnd=Math.random)=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=rnd()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const dayRand=()=>{const d=new Date;let x=Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5);return()=>{x=x+0x6D2B79F5|0;let t=Math.imul(x^x>>>15,1|x);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
// five or six unread books and two or three read ones; "x" (or out, or bl) keeps a book out: not on sale yet, or used in a wrapped pair
const today=A=>{
  const rnd=dayRand(),n=5+(rnd()*2|0),ok=s=>A.filter(b=>b.s==s&&!b.x&&!b.out&&!b.bl).sort((a,b)=>a.id<b.id?-1:1);
  let H=[...shuffle(ok('tbr'),rnd).slice(0,n),...shuffle(ok('read'),rnd).slice(0,HAND-n)],k=40;
  do H=shuffle(H,rnd);while(--k&&H.some((b,i)=>i&&b.tone==H[i-1].tone));
  return H;
};
return{TONES,tones,shuffle,today};
})();
