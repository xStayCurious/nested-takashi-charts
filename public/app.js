// The interface. The model lives in model.js, the Markdown format in markdown.js, syncing in sync.js.
import {S,setS,hooks,RING,ringOf,keyAt,posOf,EIGHT,PALETTES,GOAL,FEELINGS,SHAPES,SIZES,defaults,example,isExample,normalise,cleanName,uid,addr,cell,text,put,nameOf,all,same,chartsAt,kids,isAt,make,relink,blockChart,swapSquares,swapPillars,canSwap,under,canEnter,roomIn,putInside,relocate,isFree,makeOwn,joinRings,feelingsWithin,ownFeelings,eachItem,eachPlace,holders,getAt,setAt,takeAway,plant,above,hasInside,foldInside,foldChart,canUnfold,unfold,turnGroup,intoGroup,nestIn,nestGroup,nestChart,holds,listPlaces,shownIn,sizeOf,linkLists,nameLists,tidyShows,dropIds,isLinked,isInside,isWithin,samePlace,orderOf,ruleFor,fits,moveInto,swapItems,addTo,eachGroup,toLoose,tidyLinks,filled} from './model.js';
import {toFiles,parseFile} from './markdown.js';
import {runSync,reconcile} from './sync.js';
import {zip,unzip} from './zip.js';
import * as drive from './drive.js';
import * as folder from './folder.js';

/* ---------- This browser's copy: always kept, so the app works offline ---------- */
const DATA='harada.data',VIEW='harada.view',LINK='harada.sync';
const store={
 load(k){return localStorage.getItem(k)},
 save(k,v){localStorage.setItem(k,v)}};
let saveOk=true,notice='';
try{
 const raw=store.load(DATA);
 if(raw){try{setS(normalise(JSON.parse(raw)))}catch{store.save(DATA+'.unreadable',raw);notice='Saved data could not be read. A copy was kept in this browser.'}}
}catch{saveOk=false}
if(!S)setS(example());
let ui={chart:'',view:innerWidth<700?'one':'full',page:'chart',folded:[],hz:'',words:false};
try{const u=JSON.parse(store.load(VIEW)||'{}');
 if(typeof u.chart==='string')ui.chart=u.chart;
 if(['full','one','out','read'].includes(u.view))ui.view=u.view;
 // Back after a break: open for reading, if that's how they like it.
 if(u.seen&&Date.now()-u.seen>30*60000&&S.prefs.readFirst&&!isExample())ui.view='read';
 ui.words=u.words===true;
 if(Array.isArray(u.folded))ui.folded=u.folded}catch{}
let sel=40,wantLink=S.prefs.linkDefault;
const keep=()=>{try{store.save(DATA,JSON.stringify(S));saveOk=true}catch{saveOk=false}};
const save=()=>{keep();soon()};
const saveUi=()=>{try{store.save(VIEW,JSON.stringify({chart:ui.chart,view:ui.view,folded:ui.folded,words:ui.words,seen:Date.now()}))}catch{}};
addEventListener('storage',e=>{if(e.key===DATA&&e.newValue)try{setS(normalise(JSON.parse(e.newValue)));refresh()}catch{}});

/* ---------- Undo ---------- */
let past=[],future=[],lastTag='',lastAt=0;
function mark(tag=''){
 const now=Date.now();
 if(!tag||tag!==lastTag||now-lastAt>2500){past.push(JSON.stringify(S));if(past.length>80)past.shift();future=[]}
 lastTag=tag;lastAt=now;
}
function step(from,to){if(!from.length)return;letGo();to.push(JSON.stringify(S));setS(JSON.parse(from.pop()));lastTag='';save();render()}

/* Run an async change as one undo step, putting everything back if cancelled. */
async function attempt(fn){
 const snap=JSON.stringify(S),r=await fn();
 if(r){joinRings();past.push(snap);future=[];lastTag='';save()}else setS(JSON.parse(snap));
 return r;
}
/* The same for a change that happens at once. fn returns nothing when it can't be done. */
function turnTo(fn){const snap=JSON.stringify(S),r=fn();if(!r){setS(JSON.parse(snap));return null}joinRings();past.push(snap);future=[];lastTag='';save();return r}
/* ---------- Drawing helpers ---------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,m=>'&#'+m.charCodeAt()+';');
const inkOn=h=>{const[r,g,b]=[1,3,5].map(i=>{const v=parseInt(h.slice(i,i+2),16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b>.2?'#1d1a22':'#ffffff'};
const colour=(c,k)=>cell(c,k).c||(k==='g'?GOAL:k[0]==='p'?PALETTES[S.prefs.palette][k[1]]:colour(c,'p'+k[1]));
const paint=(c,k)=>{const h=colour(c,k);return`--c:${h};--t:${inkOn(h)}`};
const NEST='<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="1" y="1" width="10" height="10" rx="1"/><path d="M4.3 1v10M7.7 1v10M1 4.3h10M1 7.7h10" stroke-width=".9"/></svg>';
const undos=()=>[['undo','Undo',past],['redo','Redo',future]].map(([f,name,l])=>`<button class="bare ${ui.words?'':'pic'}" data-do="${f}" aria-label="${name}" title="${name}" ${l.length?'':'disabled'}>${ui.words?name:ICONS[f]}</button>`).join('');
const term=k=>S.prefs.terms[k[0]];
const svg=d=>`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
/* Nine small squares, with the ones shared with the parent filled in. */
const nine=full=>svg([0,1,2,3,4,5,6,7,8].map(i=>`<rect x="${3+i%3*6.6}" y="${3+(i/3|0)*6.6}" width="4.8" height="4.8" rx="1" stroke-width="1.3" ${full(i)?'fill="currentColor"':'opacity=".6"'}/>`).join(''));
const ICONS={turn:svg('<path d="M4 9h14M14 5l4 4-4 4M20 16H6M10 12l-4 4 4 4"/>'),full:svg('<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>'),
 one:svg('<path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"/><rect x="8" y="8" width="8" height="8" rx="1.5" fill="currentColor"/>'),
 out:svg('<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>'),
 read:svg('<path d="M12 6.5C10 5 7 4.5 3 4.5v13.500c4 0 7 .5 9 2 2-1.500 5-2 9-2V4.500c-4 0-7 .5-9 2zM12 6.500V20"/>'),
 undo:svg('<path d="M8.5 5L4 9.5 8.5 14M4 9.5h10a5.5 5.5 0 0 1 0 11H9"/>'),redo:svg('<path d="M15.5 5L20 9.5 15.5 14M20 9.5H10a5.5 5.5 0 0 0 0 11h5"/>'),
 u:svg('<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>'),
 none:nine(()=>false),goal:nine(i=>i===4),block:nine(()=>true),
 l:svg('<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>'),w:svg('<path d="M6 8v8"/><circle cx="6" cy="5" r="2.6" fill="currentColor"/><circle cx="6" cy="19" r="2.6"/><path d="M13 5h8M13 19h8"/>'),
 link:svg('<path d="M10 13.500a4.500 4.500 0 0 0 6.600.4l3-3a4.500 4.500 0 0 0-6.400-6.400l-1.300 1.300M14 10.500a4.500 4.500 0 0 0-6.600-.4l-3 3a4.500 4.500 0 0 0 6.400 6.400l1.300-1.300"/>')};
const SWAP=svg('<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>'),INTO=svg('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 7v9M8.5 12.5L12 16l3.5-3.5"/>');
const seg=(act,opts,on)=>`<div class="seg">${opts.map(([v,l])=>`<button data-do="${act}" data-v="${v}" aria-pressed="${v===on}"${ICONS[v]&&!ui.words?` class="pic" aria-label="${l}" title="${l}">${ICONS[v]}`:`>${l}`}</button>`).join('')}</div>`;
const shares=x=>{const from=text(x.parent.c,x.parent.k)||'an empty square';
 return{none:`Separate from “${from}”. Edits stay here.`,goal:`The centre square is shared with “${from}”.`,block:`The centre 3×3 is shared with “${from}” in the parent. Edit either one.`}[x.link]};

/* An open ring that wants filling, an arrow on its way, a full and settled circle, a heart, a question and a moon.
   They are stored by number, so new ones go at the end; ORDER is how they are offered. */
const ORDER=[5,1,2,3,4,6];
const FEEL=['',svg('<circle cx="12" cy="12" r="6.5" stroke-width="2.8"/>'),svg('<path d="M12 19V6M6.5 11.5L12 6l5.5 5.5" stroke-width="2.8"/>'),svg('<circle cx="12" cy="12" r="7" fill="currentColor"/>'),
 svg('<path d="M12 19.5L5 12.6a4.3 4.3 0 0 1 6.1-6.1l.9.9.9-.9a4.3 4.3 0 0 1 6.1 6.1z" stroke-width="2.5"/>'),
 svg('<path d="M8 8.7a4 4 0 1 1 5.8 3.6c-1.2.6-1.8 1.3-1.8 2.7M12 19.4v.1" stroke-width="2.8"/>'),
 svg('<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" fill="currentColor"/>')];
/* What is felt further in. Only feelings that ask for something show on the square; At home and Resting stay quiet. */
const ASKS=[4,1,2,5];
let within=feelingsWithin(),held=holders(),lists=listPlaces(); // lists: where each list that others show is; held: charts that belong to an item in a list or path
const asksInChart=c=>{const f=feelingsWithin(),n=new Set(['g',...EIGHT.map(i=>'p'+i)].flatMap(k=>[cell(c,k).s,...(k==='g'?[]:[...f(c,k).values()].map(x=>x.n))]));return ASKS.filter(x=>n.has(x))};
const asksIn=(c,k)=>{if(k==='g')return[];const f=[...within(c,k).values()];return ASKS.filter(n=>f.some(x=>x.n===n))};
const withinMark=a=>a.length?`<span class="within" title="Inside: ${a.map(n=>FEELINGS[n]).join(', ')}">${a.map(n=>n===4?FEEL[4].replace('class="ic','class="love ic'):FEEL[n]).join('')}</span>`:'';
const feelMark=(n,a=[])=>n||a.length?`<em class="feel">${n?`<span title="${FEELINGS[n]}">${FEEL[n]}</span>`:''}${withinMark(a)}</em>`:'';
const feelRow=(act,on,what)=>`<div class="feels" role="group" aria-label="How you feel about ${esc(what)}">${ORDER.map(n=>`<button data-do="${act}" data-v="${n}" aria-pressed="${on===n}">${FEEL[n]}${FEELINGS[n]}</button>`).join('')}</div>`;
function square(pos){
 const c=ui.chart,k=keyAt(pos),v=cell(c,k),h=S.horizons.find(h=>h.id===v.h),n=chartsAt(c,k).length,asks=asksIn(c,k);
 const cls=['sq',k[0],(v.t||'').length>24&&'long',!v.t&&'empty',/\S{12}/.test(v.t||'')&&'wide',k[0]==='a'&&v.c&&'own',v.s&&'f'+v.s,pos===sel?'sel':k===keyAt(sel)&&'twin'].filter(Boolean).join(' ');
 return`<div class="${cls}" style="${paint(c,k)}" data-pos="${pos}" role="button" tabindex="${pos===sel?0:-1}" aria-label="${esc(term(k)+': '+(v.t||'empty')+(v.s?', '+FEELINGS[v.s]:'')+(asks.length?', inside: '+asks.map(n=>FEELINGS[n]).join(', '):'')+(n?', has its own chart':'')+(v.l?', '+count(v.l.length,'list'):'')+(v.w?', '+count(v.w.length,'path'):''))}"><span>${esc(v.t||'')}</span>${ui.view==='one'&&zooms(pos)?inside(c,k):''}${h?`<i style="--h:${h.color}" title="${esc(h.name)}"></i>`:''}${n?NEST:''}${v.n?'<b class="nt" title="Has notes"></b>':''}${feelMark(v.s,asks)}${kinds(v)}</div>`;
}
const KIND={l:'List',w:'Path'},count=(n,w)=>n+' '+w+(n===1?'':'s'),hereIn=w=>w?.findIndex(i=>i.h)??-1;
/* Small marks on a square: how long its list is, and how far along its path. */
const steps=w=>{const l=w[0].s;return w.length>1&&w.length<7&&w.some(p=>p.f)?ICONS.w+w.map(p=>p.f?`<q>${FEEL[p.f]}</q>`:'<q>·</q>').join(''):w.length>1||!l.length?ICONS.w+w.length:l.length<7?`<s>${l.map((_,i)=>`<u${i<=hereIn(l)?' class="on"':''}></u>`).join('')}</s>`:`${ICONS.w}${hereIn(l)+1}/${l.length}`};
const total=l=>l.reduce((n,p)=>n+sizeOf(p,lists),0);
const kinds=v=>v.l||v.w||v.u?`<em class="kind">${v.l?`<span title="${v.l.length>1?'Lists':'List'}">${ICONS.l}${total(v.l)}</span>`:''}${v.w?`<span title="${v.w.length>1?'Paths':'Path'}">${steps(v.w)}</span>`:''}${v.u?`<span title="${count(v.u.length,'link')}">${ICONS.u}</span>`:''}</em>`:'';
/* In the 3×3 view the centre is a way in: tapping one of the eight areas opens its own 3×3. */
const zooms=pos=>(pos/9|0)===4&&pos!==40&&!!text(ui.chart,keyAt(pos));
const inside=(c,k)=>`<em class="in" aria-hidden="true">${[0,1,2,3,4,5,6,7,8].map(i=>`<u${i===4||text(c,'a'+k[1]+ringOf(i))?' class="on"':''}></u>`).join('')}</em>`;
const block=b=>`<div class="block">${[0,1,2,3,4,5,6,7,8].map(i=>square(b*9+i)).join('')}</div>`;

function drawChart(){
 const c=ui.chart,x=S.charts[c],trail=[];
 for(let id=c;;){const p=S.charts[id].parent,h=held.get(id);
  if(p)id=p.c;else if(h){trail.unshift(`<button data-do="jump" ${attrs(h)}>${esc(getAt(h).t||'Item')}</button>`);if(!h.c)break;id=h.c}else break;
  trail.unshift(`<button data-do="go" data-id="${id}">${esc(nameOf(id))}</button>`)}
 let h=`<div class="top">${me()}<button id="menu" data-do="nav">Charts</button>${seek()}
 ${undos()}${chip()}</div>${trail.length?`<nav class="crumbs" aria-label="Parent charts">${trail.join('/')}/</nav>`:''}
 <div class="head"><div><h1>${esc(nameOf(c))}</h1></div>${seg('view',[['full','Full chart'],['one','One 3×3'],['out','Outline'],['read','Read']],ui.view)}
 <button id="words" role="switch" aria-checked="${!ui.words}" data-do="words" aria-label="Show icons instead of words" title="Words or icons"><span>abc</span><u></u>${ICONS.full}</button></div>`;
 if(x.parent){
  h+=`<div class="link ${ui.words?'':'pics'}">${ui.words?`<span>${esc(shares(x))}</span>`:`<span title="${esc(shares(x))}">${ICONS.link}</span>`}${seg('relink',[['none','Separate'],['goal','Link centre'],['block','Link 3×3']],x.link)}<button class="q" data-do="linkhelp" aria-label="What do these mean?" title="What do these mean?">?</button></div>`;
 }
 if(ui.view==='full')h+=`<div class="wrap full"><div class="scroll"><div><div class="grid">${[0,1,2,3,4,5,6,7,8].map(block).join('')}</div></div></div></div>`;
 else if(ui.view==='one'){const b=sel/9|0;
  const near=d=>{const i=(ringOf(b)+d+8)%8,n=text(c,'p'+i)||term('p')+' '+(i+1);return`<button data-do="block" data-v="${RING[i]}" aria-label="${d<0?'Previous':'Next'}: ${esc(n)}">${d<0?'←':'→'}</button>`};
  h+=`<div class="focus"><div class="wrap one">${block(b)}</div>${b===4?'':`<div class="step">${near(-1)}<button data-do="block" data-v="4">Back to ${esc(nameOf(c))}</button>${near(1)}</div>`}</div>`}
 else if(ui.view==='read')h+=drawRead(c);
 else{const li=(k,cls='')=>{const v=cell(c,k),hz=S.horizons.find(h=>h.id===v.h);return`<button class="li ${cls} ${v.t?'':'empty'} ${keyAt(sel)===k?'sel':''}" style="${paint(c,k)}" data-do="pick" data-k="${k}"><span class="dot"></span><span>${esc(v.t||'Empty '+term(k).toLowerCase())}</span>${hz?`<small>${esc(hz.name)}</small>`:''}${v.s?`<span class="ok" title="${FEELINGS[v.s]}">${FEEL[v.s]}</span>`:''}${withinMark(asksIn(c,k))}${['l','w'].map(f=>v[f]?`<span class="ok" title="${KIND[f]}">${ICONS[f]}</span>`:'').join('')}${chartsAt(c,k).length?`<span style="width:14px;flex:none">${NEST}</span>`:''}</button>`};
  h+=`<div class="out">${EIGHT.map(i=>`<section>${li('p'+i,'hd')}${EIGHT.map(j=>li('a'+i+j)).join('')}</section>`).join('')}<button data-do="copyout">Copy outline</button></div>`}
 return h;
}
/* The whole chart as a page: only what has been written, with nested squares under the ones they grew from. */
function drawRead(c){
 const say=n=>n?`<p class="n">${esc(n)}</p>`:'';
 const more=i=>`${i.s?` <small class="said">${FEEL[i.s]}${FEELINGS[i.s]}</small>`:''}${S.charts[i.x]?` <button class="open" data-do="go" data-id="${i.x}" aria-label="Open the chart for ${esc(i.t||'this item')}">Open chart</button>`:''}${say(i.n)}${rows(i)}`;
 const fromElsewhere=p=>shownIn(p,lists).filter(x=>x.g?.s.length).map(x=>{const w=x.to.f==='w',at=w?hereIn(x.g.s):-1;return`<small class="said from">${ICONS.link}${esc([getAt(x.to).t,x.g.t!==p.t&&x.g.t].filter(Boolean).join(' › ')||sourceName(x))}</small><${w?'ol class="rw"':'ul class="rl"'}>${x.g.s.map((i,n)=>`<li class="${n<at?'past':n===at?'here':''}">${esc(i.t||i.n||'')}${n===at?' <small>I’m here</small>':''}</li>`).join('')}</${w?'ol':'ul'}>`}).join('');
 const rows=v=>linkList(v)+(v.l||[]).map(p=>(p.t?`<h4>${esc(p.t)}</h4>`:'')+(p.s.length?`<ul class="rl">${p.s.map(i=>`<li>${esc(i.t||'')}${more(i)}</li>`).join('')}</ul>`:'')+fromElsewhere(p)).join('')+(v.w||[]).map(p=>(p.t||p.f?`<h4>${esc(p.t||'Path')}${p.f?` <small class="said">${FEEL[p.f]}${FEELINGS[p.f]}</small>`:''}</h4>`:'')+(p.s.length?`<ol class="rw">${p.s.map((i,n)=>`<li class="${n<hereIn(p.s)?'past':i.h?'here':''}">${esc(i.t||'')}${i.h?' <small>I’m here</small>':''}${more(i)}</li>`).join('')}</ol>`:'')+fromElsewhere(p)).join('');
 const tags=(v,k)=>{const h=S.horizons.find(h=>h.id===v.h),o=chartsAt(c,k).filter(x=>x.id!==c);
  return(h?` <small><span class="dot o" style="--c:${h.color}"></span> ${esc(h.name)}</small>`:'')+(v.s?` <small class="said">${FEEL[v.s]}${FEELINGS[v.s]}</small>`:'')+(o.length?` <button class="open" data-do="go" data-id="${o[0].id}" aria-label="Open the chart for ${esc(v.t||'this square')}">Open chart</button>`:'')};
 const parts=EIGHT.map(i=>{
  const p=cell(c,'p'+i),deep=chartsAt(c,'p'+i).find(x=>x.link==='block'&&isAt(x,c,'p'+i));
  const items=EIGHT.map(j=>{const k='a'+i+j,v=cell(c,k),sub=deep?EIGHT.map(q=>text(deep.id,'a'+j+q)).filter(Boolean):[];
   return filled(v)||sub.length?`<li><span>${esc(v.t||'Untitled')}</span>${tags(v,k)}${say(v.n)}${rows(v)}${sub.length?`<ul>${sub.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}</li>`:''}).join('');
  return filled(p)||items?`<section style="${paint(c,'p'+i)}"><h2>${esc(p.t||term('p')+' '+(i+1))}</h2>${tags(p,'p'+i)}${say(p.n)}${rows(p)}${items?`<ul>${items}</ul>`:''}</section>`:''}).join('');
 return`<article class="read">${say(cell(c,'g').n)}${rows(cell(c,'g'))}${parts?`<div class="cols">${parts}</div>`:'<p class="mute">Nothing written here yet. Choose Full chart to start.</p>'}</article>`;
}
const bar=t=>`<div class="top">${me()}<button id="menu" data-do="nav">Charts</button>${seek()}${chip()}</div><div class="head"><h1>${t}</h1></div>`;
/* ---------- What is open ----------
   A square, a loose item, and any item in a list or path can all hold the same things. `loose` is the loose item that is open,
   and `deep` the steps from there (or from the selected square) down to an item. The list, path, feeling and note controls work on
   whatever that leads to. Each step remembers its text, to find its item again after an undo or a change from another device. */
let loose='',deep=[],placing=null,project='',newKind='t';
const looseItem=id=>S.inbox.find(x=>x.id===id),projectOf=id=>S.projects.find(p=>p.id===id);
const curPlace=()=>({...(loose?{loose}:{c:ui.chart,k:keyAt(sel)}),path:deep.map(s=>s.at)});
const cur=()=>getAt(curPlace())||{};
const curTag=()=>(loose||ui.chart+keyAt(sel))+deep.map(s=>s.at.join('.')).join('/');
const only=v=>Object.fromEntries(Object.entries(v).filter(([,x])=>Array.isArray(x)?x.length:x));
function setCur(v){setAt(curPlace(),only(v));if(deep.length)deep.at(-1).t=(v.t||'').trim()}
const stepsTo=p=>(p.path||[]).map((at,n)=>({at:[...at],t:(getAt({...p,path:p.path.slice(0,n+1)})?.t||'').trim()}));
function findDeep(){
 const base=loose?{loose}:{c:ui.chart,k:keyAt(sel)},ok=[];
 for(const s of deep){const v=getAt({...base,path:ok.map(q=>q.at)}),[f,i,n]=s.at,is=x=>x&&(x.t||'').trim()===s.t;
  if(!is(v?.[f]?.[i]?.s[n])){let hit=null;v?.[f]?.forEach((g,a)=>g.s.forEach((x,b)=>{if(!hit&&is(x))hit=[f,a,b]}));if(hit)s.at=hit;else if(!v?.[f]?.[i]?.s[n])break}
  ok.push(s)}
 if(ok.length<deep.length){deep=ok;ui.page='loose'}
}
/* A place as attributes, for a button that goes there. */
const attrs=p=>[p.loose?`data-loose="${p.loose}"`:`data-id="${p.c}" data-k="${p.k}"`,p.path?.length?`data-path="${p.path.map(s=>s.join('.')).join('/')}"`:'',p.i===undefined?'':`data-n="${p.i}" data-f="${p.f||'w'}"`].join(' ');
const placeOf=d=>({...(d.loose?{loose:d.loose}:{c:d.id,k:d.k}),path:(d.path||'').split('/').filter(Boolean).map(s=>{const[f,i,n]=s.split('.');return[f,+i,+n]}),...(d.n===undefined?{}:{f:d.f||'w',i:+d.n})});
/* Go to a place: a square, an item, one of its lists or paths (f, i), or a line in that (row). */
function visit(p){
 const steps=stepsTo(p);$('#toast').hidden=true;document.body.classList.remove('nav');
 if(p.loose)loose=p.loose;
 else{
  if(ui.view==='read'||ui.view==='out')ui.view=innerWidth<700?'one':'full';
  if(placing||!steps.length&&!p.f){go(p.c,posOf(p.k,true));if(!placing)sheet(true);return}
  loose='';ui.chart=p.c;sel=posOf(p.k,true)}
 deep=steps;ui.page='loose';
 if(p.f){openItems(p.f,p.i);if(p.row!==undefined)showRow(p.row)}else{sheet(false);render();$('#main').scrollTop=0}
}
const paintOf=p=>{const v=getAt(p);return v?.c&&p.path?.length?`--c:${v.c};--t:${inkOn(v.c)}`:p.loose?looseTint(looseItem(p.loose)):paint(p.c,p.k)};
const whereOf=e=>{if(e.i!==undefined)return'Path in '+(e.of||'a square');
 if(e.path?.length){const s=e.path.at(-1),v=getAt({...e,path:e.path.slice(0,-1)}),g=v[s[0]][s[1]];return[v.t,g.t].filter(Boolean).join(' › ')||KIND[s[0]]}
 return e.loose?projectOf(looseItem(e.loose).p)?.name||'Loose thoughts':whereIs(e.c,e.k)};
const placeRow=(e,t,icon='<span class="dot"></span>')=>`<button class="li" style="${paintOf(e)}" data-do="jump" ${attrs(e)}>${icon}<span>${esc(t||'(no title)')}</span><small>${esc(whereOf(e))}</small></button>`;
/* What a line in a list holds beyond its text. */
const itemMarks=(i,at)=>{const asks=ASKS.filter(n=>[...within.item(i,at).values()].some(f=>f.n===n));
 return i.s||i.l||i.w||i.u||S.charts[i.x]||asks.length||i.c?`<em class="has" style="${i.c?`--c:${i.c}`:''}">${i.c?'<span class="dot"></span>':''}${i.s?`<span title="${FEELINGS[i.s]}">${FEEL[i.s]}</span>`:''}${withinMark(asks)}${i.l?`<button data-do="jump" ${attrs({...at,f:'l',i:0})} aria-label="Open its list, ${count(total(i.l),'item')}">${ICONS.l}${count(total(i.l),'item')}</button>`:''}${i.w?`<button data-do="jump" ${attrs({...at,f:'w',i:0})} aria-label="Open its path">${ICONS.w}${count(total(i.w),'stage')}</button>`:''}${S.charts[i.x]?`<span title="Has its own chart">${ICONS.full}</span>`:''}${i.u?`<span title="${count(i.u.length,'link')}">${ICONS.u}</span>`:''}</em>`:''};
const linkName=u=>{try{const x=new URL(u);return x.hostname.replace(/^www\./,'')+(x.pathname.length>1?x.pathname.replace(/\/$/,''):'')}catch{return u}};
const linkList=(v,edit)=>v.u?`<div class="links">${v.u.map((u,n)=>`<span><a href="${esc(u)}" target="_blank" rel="noopener noreferrer" title="${esc(u)}">${ICONS.u}<b>${esc(linkName(u))}</b></a>${edit?`<button class="bare" data-do="unlink" data-v="${n}" aria-label="Remove this link" title="Remove this link">${CROSS}</button>`:''}</span>`).join('')}</div>`:'';
const looseTint=v=>{const h=projectOf(v.p)?.color||PALETTES[S.prefs.palette][0];return`--c:${h};--t:${inkOn(h)}`};
const looseRow=v=>`<button class="li" style="${looseTint(v)}" data-do="loose" data-drag="loose" data-id="${v.id}"><span class="dot o"></span><span>${esc(v.t||v.l?.[0].t||v.l?.[0].s[0]?.t||v.w?.[0].t||v.n||'(no title)')}</span>${v.s?`<span class="ok" title="${FEELINGS[v.s]}">${FEEL[v.s]}</span>`:''}${v.n?`<span class="ok" title="Has notes">${NOTE}</span>`:''}${v.l?`<span class="ok" title="List">${ICONS.l}${total(v.l)}</span>`:''}${v.w?`<span class="ok" title="Path">${ICONS.w}${v.w.length>1?v.w.length:''}</span>`:''}${v.u?`<span class="ok" title="Link">${ICONS.u}</span>`:''}</button>`;
const KINDS=[['t','Thought','What’s on your mind?'],['l','List','Name the list'],['w','Path','Name the path']];
const adder=p=>`<form id="addthought" data-p="${p}"><div class="seg">${KINDS.map(([v,l])=>`<button type="button" data-do="newkind" data-v="${v}" aria-pressed="${newKind===v}">${l}</button>`).join('')}</div>
 <div class="thought"><input id="newthought" aria-label="New ${KINDS.find(k=>k[0]===newKind)[1].toLowerCase()}" placeholder="${KINDS.find(k=>k[0]===newKind)[2]}" maxlength="400"><button class="main">Add</button></div></form>`;
function drawThoughts(){
 const list=S.inbox.filter(v=>!v.p);
 return bar('Loose thoughts')+`<div class="out"><p class="mute">Thoughts, lists and paths can wait here until you know where they belong. Open one to put it in a project or place it in a chart.</p>${adder('')}
 ${list.map(looseRow).join('')||'<p style="padding:20px 0">Nothing waiting.</p>'}</div>`;
}
const projectPick=p=>`<label>Project<select id="inproject"><option value="">None</option>${S.projects.map(x=>`<option value="${x.id}" ${x.id===p?'selected':''}>${esc(x.name||'Untitled project')}</option>`).join('')}<option value="+">New project…</option></select></label>`;
const topBack=(act,label)=>`<div class="top keep"><button data-do="${act}" class="backto">← ${esc(label)}</button>${seek()}${undos()}${chip()}</div>`;
/* The way back up from an item inside other items. */
const climb=()=>deep.length?`<nav class="crumbs" aria-label="Where this is"><button data-do="climb" data-v="0">${esc(getAt({...curPlace(),path:[]})?.t||'Start')}</button>/${deep.slice(0,-1).map((s,n)=>`<button data-do="climb" data-v="${n+1}">${esc(s.t||'Item')}</button>/`).join('')}</nav>`:'';
const tint=v=>v.c?`--c:${v.c};--t:${inkOn(v.c)}`:loose?looseTint(looseItem(loose)):paint(ui.chart,keyAt(sel));
const horizonPick=id=>`<label>Horizon<select id="horizon"><option value="">None</option>${S.horizons.map(h=>`<option value="${h.id}" ${h.id===id?'selected':''}>${esc(h.name)}</option>`).join('')}</select></label>`;
const colourPick=(v,now,what='')=>`<div><small>Colour${what}</small><div class="sw"><button class="none" data-do="colour" data-v="" aria-pressed="${!v.c}">Default</button>${[...new Set(PALETTES[S.prefs.palette])].map(h=>`<button style="--c:${h}" data-do="colour" data-v="${h}" aria-label="Colour ${h}" aria-pressed="${v.c===h}"></button>`).join('')}<input type="color" id="anycolour" aria-label="Any colour" value="${now}"></div></div>`;
/* A loose item, or an item in any list or path, as a page of its own. */
function drawLoose(){
 const v=cur(),item=deep.length>0,at=curPlace();let back=projectOf(v.p)?.name||'Loose thoughts';
 if(item){const[f,i]=deep.at(-1).at,up=getAt({...at,path:at.path.slice(0,-1)});back=wayName(up[f][i],i,f)}
 if(shown!==curTag()){shown=curTag();more=insideOpen=false}
 const x=item&&S.charts[v.x],has=S.horizons.find(h=>h.id===(item?v.z:v.h))?.name;
 return topBack('closeloose',back)+climb()+`<div class="items one-loose" style="${tint(v)}">
 <textarea id="title" rows="2" maxlength="400" aria-label="Text" placeholder="Write a thought">${esc(v.t||'')}</textarea>${feelRow('feel',v.s,'this')}
 ${insideList([...within.item(v,at).values()])}${linkList(v,true)}${x?`<div class="drill glance"><h2>${ICONS.full}Chart</h2><button class="main" data-do="go" data-id="${v.x}">Open its chart</button></div>`:''}
 ${['l','w'].map(f=>v[f]?glance(f,v[f]):'').join('')}
 <div class="btns">${addWays(v)}${item&&!x?`<button data-do="itemchart" class="add">${ICONS.full}Add a chart</button>`:''}</div>
 <label>Notes<textarea id="notes" rows="4" maxlength="20000" placeholder="Why it matters, what it looks like, open questions">${esc(v.n||'')}</textarea></label>
 ${item?'':`${projectPick(v.p)}<div class="btns"><button class="main" data-do="placeloose">Place in a chart</button><button data-do="t2chart" data-id="${v.id}">Start a chart</button></div>`}
 <details id="more" ${more?'open':''}><summary>Extra options${has?`<small>${esc(has)}</small>`:''}</summary><div class="btns">${extraBtns}</div>${horizonPick(item?v.z:v.h)}${colourPick(v,v.c||(loose?projectOf(looseItem(loose).p)?.color||PALETTES[S.prefs.palette][0]:colour(ui.chart,keyAt(sel))))}
 <div class="btns"><button data-do="${item?'itemdrop':'tdel'}" ${item?'':`data-id="${v.id}"`}>Delete</button></div></details></div>`;
}
const extraBtns=`<button data-do="addlink" class="add">${ICONS.u}Add a URL</button><button data-do="turn" class="add">${ICONS.turn}Turn into…</button>`;
/* Charts that stand on their own. One held by an item is listed under that item's chart. */
const isTop=x=>!x.parent&&!held.get(x.id)?.c;
function drawProject(){
 const p=projectOf(project),charts=all().filter(x=>isTop(x)&&x.p===p.id),others=all().filter(x=>isTop(x)&&x.p!==p.id),items=S.inbox.filter(v=>v.p===p.id);
 return`<div class="top">${me()}<button id="menu" data-do="nav">Charts</button>${seek()}${undos()}${chip()}</div>
 <div class="out" style="--c:${p.color}"><div class="pname"><input type="color" id="pcolour" value="${p.color}" aria-label="Project colour"><input id="pname" maxlength="60" aria-label="Project name" placeholder="Name this project" value="${esc(p.name)}"></div>
 <h2>Charts</h2>${charts.map(x=>`<div class="pair-row"><button class="li" data-do="go" data-id="${x.id}" style="--c:${colour(x.id,'g')}"><span class="dot"></span><span>${esc(nameOf(x.id))}</span>${withinMark(asksInChart(x.id))}</button><button class="bare tool" data-do="unproject" data-id="${x.id}" aria-label="Take ${esc(nameOf(x.id))} out of this project" title="Take out of this project">${CROSS}</button></div>`).join('')||'<p class="mute">No charts here yet.</p>'}
 <div class="btns"><button data-do="new" data-p="${p.id}">New chart</button>${others.length?`<select id="addchart" aria-label="Add a chart you already have"><option value="">Add one you have…</option>${others.map(x=>`<option value="${x.id}">${esc(nameOf(x.id))}</option>`).join('')}</select>`:''}</div>
 <h2>Thoughts, lists and paths</h2>${adder(p.id)}${items.map(looseRow).join('')||'<p class="mute">Nothing here yet.</p>'}
 <div class="btns" style="margin-top:36px"><button class="bare" data-do="delproject">Delete project</button></div></div>`;
}
const openLoose=id=>visit({loose:id});
function openProject(id){project=id;ui.page='project';document.body.classList.remove('nav');sheet(false);render();$('#main').scrollTop=0}
/* target: a loose item's id or a chart's. */
function setProject(target,p){mark();const x=looseItem(target)||S.charts[target];if(p)x.p=p;else delete x.p;save();render()}
let projectFor='';
function newProject(target=''){projectFor=target;openDlg('<form data-stay id="newproj"><h2>New project</h2><p class="mute">Somewhere to gather charts, thoughts, lists and paths.</p><input id="projname" maxlength="60" aria-label="Project name" placeholder="Name" autocomplete="off"><div class="btns"><button type="button" data-do="closedlg">Cancel</button><button class="main">Create</button></div></form>');$('#projname').focus()}
function addProject(name){
 const id=uid();mark();S.projects.push({id,name:cleanName(name).replace(/["\\]/g,'').trim(),color:PALETTES[S.prefs.palette][S.projects.length%8]});$('#dlg').close();
 const x=projectFor&&(looseItem(projectFor)||S.charts[projectFor]);
 if(x){x.p=id;save();render()}else{save();openProject(id)}}
/* Begin choosing a square for whatever is open. */
function startPlacing(){placing={...curPlace(),t:cur().t||''};if(ui.view==='read'||ui.view==='out')ui.view=innerWidth<700?'one':'full';go(ui.chart)}
async function placeAt(pos){
 const from=placing,c=ui.chart,k=keyAt(pos),name=text(c,k).trim(),v=getAt(from),what=v.t||'This';
 const mine=new Set([v.x]);eachItem(v,i=>mine.add(i.x));if([...above(c)].some(x=>mine.has(x)))return toast('That chart is inside the thing you’re placing. Choose another one.');
 if(!name){turnTo(()=>{plant(takeAway(from),c,k);return true});placing=null;sel=pos;render();return toast('Placed.',true)}
 const r=roomIn(c,k);if(r.full)return toast(`“${name}” is full. Choose another square.`);
 if(!await ask(`Put it inside “${name}”?`,`“${what}” will go in ${r.make?'a new chart for that square':'its next free square'}.`,[['','Cancel'],['y','Put inside','main']]))return;
 const x=turnTo(()=>{const it=takeAway(from),[x,q]=r.at||[makeOwn(c,k).id,'p0'];plant(it,x,q);return x});placing=null;sel=pos;render();toast(`Now inside “${name}”.`,true,x===c?'':x)}
function matches(test){
 const r=[];
 for(const x of all())for(const[k,v]of Object.entries(x.cells))if(same(addr(x.id,k),[x.id,k])&&test(v))r.push([x.id,k,v]);
 return r;
}
function drawList(){
 const hz=S.horizons.find(h=>h.id===ui.hz);
 return bar(esc(hz?.name||'Horizon'))+`<div class="out">${inHorizon(ui.hz).map(e=>placeRow(e,e.t)).join('')||'<p class="mute">Select a square and choose this horizon to see it here.</p>'}</div>`;
}
function inHorizon(id){const r=[];eachPlace((v,at)=>{if(v.h===id)r.push({...at,t:v.t});eachItem(v,(i,path)=>{if(i.z===id)r.push({...at,path,t:i.t})})});return r}
const whereIs=(c,k)=>k==='g'?'Centre':k[0]==='a'?text(c,'p'+k[1])||nameOf(c):nameOf(c);
/* ---------- Search ----------
   One box that finds anything with a name or a note and goes straight to it. */
const LENS=svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>');
const seek=()=>`<button class="seek" data-do="search" aria-label="Search everything" title="Search everything">${LENS}<span>Search</span></button>`;
/* Ignore capitals, accents and Arabic vowel marks, so that "cafe" finds "Café". */
const plain=t=>(t||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
/* The names from the outermost chart down to a square, leaving out the square itself. */
function trailOf(c,k){
 const r=k[0]==='a'?[text(c,'p'+k[1])]:[],p=S.charts[c].parent,h=held.get(c);if(k!=='g')r.unshift(nameOf(c));
 return[...(p?[...trailOf(p.c,p.k),text(p.c,p.k)]:h?namesTo(h):[]),...r].filter((t,i,l)=>t&&t!==l[i-1]);
}
/* The names on the way to an item, its own included. */
function namesTo(p){
 let v=getAt({...p,path:[]});const r=p.loose?[projectOf(v.p)?.name||'Loose thoughts',v.t]:[...trailOf(p.c,p.k),v.t];
 for(const[f,i,n]of p.path||[]){const g=v[f][i];v=g.s[n];r.push(g.t,v.t)}
 return r}
function everything(){
 const r=[],add=(kind,t,where,go,o={})=>r.push({kind,t:t||'',where:where.filter(Boolean),go,...o});
 const noted=v=>[v.n,...v.u||[]].filter(Boolean).join(' ');
 const inner=(v,where,at,style)=>{for(const f of['l','w'])v[f]?.forEach((p,i)=>{
  const to={...at,f,i};add(KIND[f],wayName(p,i,f),where,()=>visit(to),{icon:ICONS[f],style,to});
  p.s.forEach((x,n)=>{const deeper={...at,path:[...at.path||[],[f,i,n]]},names=[...where,p.t];add(f==='l'?'Item':'Stage',x.t,[...where,wayName(p,i,f)],()=>visit({...to,row:n}),{n:noted(x),style,to:deeper});inner(x,[...names,x.t],deeper,style)})})};
 for(const x of all())add('Chart',nameOf(x.id),trailOf(x.id,'g').slice(0,-1),()=>go(x.id),{n:x.parent&&x.link!=='none'?'':noted(x.cells.g||{}),icon:ICONS.full,style:paint(x.id,'g')});
 for(const p of S.projects)add('Project',p.name||'Untitled project',[],()=>openProject(p.id),{icon:`<span class="pdot"></span>`,style:'--c:'+p.color});
 for(const[c,k,v]of matches(()=>true)){
  const at={c,k},where=trailOf(c,k),style=paint(c,k);
  if(k!=='g'&&(v.t||v.n||v.u))add('Square',v.t,where,()=>visit(at),{n:noted(v),style,to:at});
  inner(v,[...where,v.t],at,style);
 }
 for(const v of S.inbox){const where=[projectOf(v.p)?.name||'Loose thoughts'],style=looseTint(v),at={loose:v.id};
  add('Loose',v.t,where,()=>visit(at),{n:noted(v),style,to:at});inner(v,[...where,v.t],at,style)}
 for(const[t,v]of[['Loose thoughts','inbox'],['What’s calling me','calling']])add('Page',t,[],()=>DO.page({dataset:{v}}));
 for(const h of S.horizons)add('Horizon',h.name,[],()=>DO.hz({dataset:{id:h.id}}),{style:'--c:'+h.color});
 return r.map(x=>({...x,a:plain(x.t),b:plain(x.n),c:plain(x.where.join(' '))}));
}
/* Every word has to appear somewhere, and at least one in the thing itself: "fantasy read" finds the Read list in Fantasy. */
function find(list,q){
 const w=plain(q).split(/\s+/).filter(Boolean),whole=w.join(' ');
 if(!w.length)return picking?list:list.filter(x=>x.kind==='Chart'||x.kind==='Project');
 const score=x=>{let s=0,own=false;
  for(const t of w){const i=x.a.indexOf(t);
   if(i>=0){own=true;s+=i===0?0:/[^\p{L}\p{N}]/u.test(x.a[i-1])?.5:2}else if(x.b.includes(t)){own=true;s+=5}else if(x.c.includes(t))s+=3;else return-1}
  return own?s+x.a.length/1000+(x.a===whole?0:x.a.startsWith(whole)?1:2):-1};
 return list.map(x=>[score(x),x]).filter(([s])=>s>=0).sort((a,b)=>a[0]-b[0]).map(([,x])=>x);
}
const HITS=40;let pool=[],hits=[],hitAt=0;
/* Search also chooses where something goes: any list or path, or a new list in anything that has none. */
let picking=null;
const within2=(p,q)=>(p.loose||p.c+p.k)===(q.loose||q.c+q.k)&&(q.path||[]).every((s,n)=>s.join()===p.path?.[n]?.join());
function pickList(from){
 const kind=x=>x.kind==='List'||x.kind==='Path';held=holders();
 const l=everything().filter(x=>x.to&&!within2(x.to,from)&&(kind(x)||x.t&&!getAt(x.to).l)),near=x=>(from.loose||x.to.c===from.c?0:3)+(kind(x)?0:x.to.path?2:1);
 openSearch({from,l:l.map(x=>kind(x)?x:{...x,kind:'New list',to:{...x.to,fresh:true}}).sort((a,b)=>near(a)-near(b))})}
function openSearch(pick=null){
 picking=pick;held=holders();pool=pick?pick.l:everything();openDlg('<div class="seekbox"><div class="seekbar"><input id="find" type="search" enterkeyhint="go" autocomplete="off" placeholder="'+(pick?'Which list or path?':'Search everything')+'" aria-label="'+(pick?'Which list or path?':'Search everything')+'" role="combobox" aria-expanded="true" aria-controls="hits"><button class="bare" data-do="closedlg">Close</button></div><div id="hits" role="listbox" aria-label="Results"></div></div>');
 showHits();$('#find').focus()}
function showHits(){
 const q=$('#find').value,r=find(pool,q);hits=r.slice(0,HITS);
 const near=x=>{const n=(x.n||'').replace(/\s+/g,' '),w=plain(q).split(/\s+/).filter(t=>t&&!x.a.includes(t)&&x.b.includes(t))[0];if(!w)return'';const i=Math.max(0,n.toLowerCase().indexOf(w)-20);return(i?'…':'')+n.slice(i,i+90)};
 $('#hits').innerHTML=(q.trim()?'':`<p class="mute">${picking?'Choose where it goes':'Squares, lists, paths, notes and charts'}</p>`)+hits.map((x,i)=>{const n=near(x);return`<button class="hit" id="hit${i}" role="option" tabindex="-1" data-do="hit" data-v="${i}" style="${x.style||''}"><i>${x.icon||'<span class="dot"></span>'}</i><span><b>${esc(x.t||'(no title)')}</b>${x.where.length?`<small>${esc(x.where.join(' › '))}</small>`:''}${n?`<small class="near">${esc(n)}</small>`:''}</span><em>${x.kind}</em></button>`}).join('')+(r.length>HITS?`<p class="mute">${r.length-HITS} more. Keep typing to narrow it down.</p>`:'');
 if(q.trim()&&!r.length)$('#hits').innerHTML='<p class="mute">Nothing matches. Try fewer letters or words.</p>';
 $('#dlg').scrollTop=0;$('#hits').scrollTop=0;markHit(0)}
function markHit(n){hitAt=n;document.querySelectorAll('.hit').forEach((e,i)=>e.setAttribute('aria-selected',i===n));const e=$('#hit'+n);if(e){$('#find').setAttribute('aria-activedescendant',e.id);if(n)e.scrollIntoView({block:'nearest'})}else $('#find').removeAttribute('aria-activedescendant')}
function jumpTo(x){$('#dlg').close();document.body.classList.remove('nav');if(!picking)return x.go();const{from}=picking,{fresh,...to}=x.to;picking=null;
 const hit=turnTo(()=>{if(fresh){const v=getAt(to);to.f='l';to.i=0;setAt(to,{...v,l:[{s:[]}]})}return intoGroup(from,to)});
 if(!hit)return toast('That is inside the thing you’re moving. Choose another place.');
 visit(hit);toast('Now an item here.',true)}
/* Point out the line that was looked for. */
function showRow(n){const e=$('#i'+n)?.closest('li');if(e){e.scrollIntoView({block:'center'});e.classList.add('found')}}
/* Everything with a pull to it, from every chart. Somewhere to reflect, so nothing here can be ticked off. */
const felts=()=>{const out=new Map();eachPlace((v,at)=>{ownFeelings(v,at,out);eachItem(v,(i,path)=>ownFeelings(i,{...at,path},out))});return[...out.values()]};
const felt=n=>felts().filter(e=>e.n===n);
function drawCalling(){
 const part=(n,say,none)=>{const r=felt(n);return`<section class="felt"><h2>${FEEL[n]}${FEELINGS[n]}</h2><p class="mute">${r.length?say:none}</p>${r.map(e=>placeRow(e,e.t)).join('')}</section>`};
 return bar('What’s calling me')+`<div class="out">${part(1,'Things you want and haven’t begun.','Nothing marked yet. Tap a square you feel drawn to and choose Calling me.')}${part(2,'Things you’ve begun and want to take further.','Nothing marked yet. Choose Reaching for something you want to take further.')}${felt(5).length?part(5,'Things you keep wondering about.'):''}${felt(4).length?part(4,'Things that matter and could be better than they are.'):''}</div>`}
/* ---------- Lists and paths ---------- */
let draft='';
const PLUS=svg('<path d="M12 6v12M6 12h12"/>'),GRIP=svg('<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="2.6"/>'),NOTE=svg('<path d="M5 5h14v10l-4 4H5zM8.5 9.5h7M8.5 13h4"/>'),HOP=svg('<path d="M4 12h14M13 6.5l5.5 5.5-5.5 5.5"/>'),CROSS=svg('<path d="M7 7l10 10M17 7L7 17"/>'),OPEN=svg('<path d="M9.5 5.5L16 12l-6.5 6.5"/>');
const waysNow=()=>cur()[ui.kind]||[];
let way=0; // which of the square's lists or paths is open
const rowsNow=()=>waysNow()[way=Math.max(0,Math.min(way,waysNow().length-1))]?.s||[];
const wayName=(p,i,f=ui.kind)=>p.t||`${KIND[f]} ${i+1}`;
function drawItems(){
 const c=ui.chart,k=keyAt(sel),v=cur(),w=ui.kind==='w',list=rowsNow(),here=w?hereIn(list):-1,word=w?'stage':'item',ways=waysNow(),kind=KIND[ui.kind].toLowerCase(),inner=loose||deep.length,here0=curPlace();
 return topBack('closeitems',inner?v.t||'Back':nameOf(c))+climb()+`<div class="items ${w?'path':''}" style="${tint(v)}"><div class="head"><div><h1>${esc(v.t||(inner?'Untitled':'Untitled square'))}</h1></div>${v.l&&v.w||v[w?'l':'w']?`<div class="seg">${['l','w'].map(f=>`<button data-do="items" data-v="${f}" aria-pressed="${ui.kind===f}">${KIND[f]}${v[f]?.length>1?'s':''}</button>`).join('')}</div>`:''}</div>
 ${ways.length?`<div class="ways tabs">${ways.length>1?ways.map((p,i)=>`<button data-do="way" data-drag="way" data-v="${i}" aria-pressed="${i===way}">${p.f?FEEL[p.f]:''}<span>${esc(wayName(p,i))}</span>${w?'':`<small>${sizeOf(p,lists)}</small>`}</button>`).join(''):''}<button data-do="newway" class="new">+ Another ${kind}</button></div>
 <input id="wayname" maxlength="100" aria-label="Name of this ${kind}" placeholder="Name this ${kind}" value="${esc(ways[way].t||'')}">${w?feelRow('wayfeel',ways[way].f,'this path'):''}`:''}
 <p class="mute">${w&&!isLinked(ways[way])?list.length?'Tap a circle to mark where you are now.':'The stages between where you are and where you’re headed.':isLinked(ways[way])?`${count(sizeOf(ways[way],lists),word)}, ${sizeOf(ways[way],lists)-list.length} linked`:list.length?count(list.length,'item'):'Anything that belongs here, as many as you like.'}</p>${shownBy(ways[way])}
 <ol id="rows">${list.map((i,n)=>`<li data-n="${n}" class="${w&&n<here?'past':w&&n===here?'here':''}">
  ${w?`<button class="stop" data-do="here" data-v="${n}" aria-pressed="${n===here}" aria-label="I’m at ${esc(i.t||'this stage')}"></button>`:''}
  <div class="what"><textarea id="i${n}" data-item="t" rows="1" maxlength="400" aria-label="${KIND[ui.kind]} ${word} ${n+1}">${esc(i.t||'')}</textarea>${n===here&&w?'<small>I’m here</small>':''}
  ${i.n?`<textarea id="n${n}" data-item="n" rows="1" maxlength="20000" aria-label="Note for ${esc(i.t||word)}" placeholder="Add a note">${esc(i.n||'')}</textarea>`:''}${itemMarks(i,{...here0,path:[...here0.path,[ui.kind,way,n]]})}</div>
  ${ways.length>1||isLinked(ways[way])?`<button class="bare tool" data-do="itemmove" data-v="${n}" aria-label="Move ${esc(i.t||word)} to another list" title="Move to another list">${HOP}</button>`:''}
  <button class="bare tool" data-do="itemdel" data-v="${n}" aria-label="Remove ${esc(i.t||word)}" title="Remove">${CROSS}</button>
  <button class="bare tool" data-do="itemopen" data-v="${n}" aria-label="Open ${esc(i.t||word)}" title="Open">${OPEN}</button>
  <button class="bare tool grip" data-grip="${n}" aria-label="Move ${esc(i.t||word)}. Drag, or use the up and down arrow keys. Right arrow puts it inside the one above" title="Drag to move, or onto another to put it inside">${GRIP}</button></li>`).join('')}</ol>
 <form id="additem" data-stay><input id="newitem" maxlength="400" enterkeyhint="done" aria-label="New ${word}" placeholder="${w?list.length?'Next stage':'Where it starts':'Add an item'}" value="${esc(draft)}"><button class="main">Add</button></form>
 ${linkedPart(ways[way])}<div class="btns linkbtn"><button data-do="linklists" class="add">${ICONS.link}${isLinked(ways[way])?'Change what’s linked':'Link lists and paths'}</button></div>
 ${ways.length?`<div class="btns"><button data-do="turn" class="add">${ICONS.turn}Turn into…</button><button class="bare" data-do="dropitems">Delete ${KIND[ui.kind].toLowerCase()}</button></div>`:''}</div>`;
}
/* A list can show the items of other lists. They stay where they are: a tap goes there, and a change there shows here. */
const nameOfList=(to,g)=>g.t||getAt(to).t||wayName(g,to.i,to.f);
const sourceName=x=>nameOfList(x.to,x.g);
const whereList=to=>namesTo(to).filter((t,i,l)=>t&&t!==l[i-1]).join(' › ');
/* A list as told apart from its namesakes: the thing it belongs to, then its own name. */
const fullName=(to,g=getAt(to)[to.f][to.i])=>[getAt({...to,path:to.path||[]}).t,g.t].filter((t,i,l)=>t&&t!==l[i-1]).join(' › ')||wayName(g,to.i,to.f);
const shownNow=()=>shownIn(waysNow()[way],lists);
const rowAt=(to,n)=>{const{f,i,...p}=to;return{...p,path:[...p.path||[],[f,i,n]]}};
const ownTo=()=>({...curPlace(),f:ui.kind,i:way});
const ruleName=r=>{const g=lists.all.find(x=>fits(x,r))?.g;return short(g?.t||r.slice(1))};
const sayRule=r=>r==='*l'?'every list':r==='*w'?'every path':'anything named '+ruleName(r);
let addIn=''; // the linked list that is being added to
function linkedPart(g){
 if(!isLinked(g))return'';const all=shownNow(),here=short(cur().t||'this');
 return(g.a?`<p class="mute always">${ICONS.link}Always includes ${g.a.map(r=>esc(sayRule(r))).join(' and ')} inside ${esc(here)}.</p>`:'')+all.map((x,n)=>{
  const off=x.via?'':`<button class="bare tool" data-do="unlinklist" data-v="${n}" aria-label="Stop showing this here" title="Stop showing this here">${CROSS}</button>`;
  if(!x.to)return`<section class="linked"><div class="lh"><p class="mute">A list that was linked here is gone.</p>${off}</div></section>`;
  const w=x.to.f==='w',at=w?hereIn(x.g.s):-1,name=fullName(x.to,x.g),key=JSON.stringify(x.to),up=whereList(x.to).split(' › ').slice(0,-1).join(' › ');
  return`<section class="linked" style="${paintOf(x.to)}" ${attrs(x.to)}><div class="lh"><button data-do="jump" ${attrs(x.to)}>${ICONS[x.to.f]}<span><b>${esc(name)}</b><small>${esc([up,x.via&&'through '+short(fullName(x.via.to,x.via.g))].filter(Boolean).join(' · '))}</small></span></button>
   <button class="bare tool plus" data-do="addhere" data-v="${n}" aria-expanded="${addIn===key}" aria-label="Add to ${esc(name)}" title="Add to ${esc(name)}">${PLUS}</button>${off}</div>
  <ul>${x.g.s.map((i,j)=>`<li class="${w?j<at?'past':j===at?'here':'':''}" ${attrs(rowAt(x.to,j))}><button data-do="jump" ${attrs(rowAt(x.to,j))}><span>${esc(i.t||i.n||'(no title)')}${w&&j===at?' <small>I’m here</small>':''}</span>${i.s?`<span class="ok" title="${FEELINGS[i.s]}">${FEEL[i.s]}</span>`:''}${kinds(i)}</button>
   <button class="bare tool" data-do="movelinked" ${attrs(rowAt(x.to,j))} aria-label="Move ${esc(i.t||'this')} to another list" title="Move to another list">${HOP}</button><button class="bare tool grip" aria-label="Drag ${esc(i.t||'this')}" title="Drag to another list, or onto something to put it inside" tabindex="-1">${GRIP}</button></li>`).join('')}</ul>
  ${addIn===key?`<form class="addin" data-stay ${attrs(x.to)}><input id="addin" maxlength="400" enterkeyhint="done" aria-label="Add to ${esc(name)}" placeholder="Add to ${esc(name)}"><button class="main">Add</button></form>`:x.g.s.length?'':'<p class="mute">Nothing in it yet.</p>'}</section>`}).join('')+(all.length?'':`<p class="mute">Nothing fits yet. It will appear here as soon as something does.</p>`)}
/* On a list that others show: where else it can be seen. */
function shownBy(g){
 const at=g?lists.all.filter(x=>x.g!==g&&isLinked(x.g)&&shownIn(x.g,lists).some(y=>y.g===g&&!y.via)):[];
 return at.length?`<p class="mute shown">Also shown in ${at.map(x=>`<button data-do="jump" ${attrs(x.to)}>${esc(whereList(x.to))}${x.g.t&&x.g.t!==g.t?' › '+esc(x.g.t):''}</button>`).join(', ')}</p>`:''}
/* Choose what to show: rules that keep themselves up to date, then single lists and paths, those inside this first. */
let linkable=[];
const rulesOn=()=>[...document.querySelectorAll('#linkform [data-rule]:checked')].map(b=>b.dataset.rule);
function linkDlg(){
 const at=curPlace(),mine=waysNow()[way]||{s:[]},P=lists=listPlaces(),t=short(cur().t||'this'),e=mine.e||[];
 linkable=P.all.filter(x=>x.g!==mine&&holds(x.g)).map(x=>({x,in:isInside(x,at,P),hand:!!mine.r?.includes(x.g.id),skip:!!x.g.id&&e.includes(x.g.id),sub:!!x.g.id&&!!mine.d?.includes(x.g.id)})).sort((a,b)=>orderOf(a.x,P)<orderOf(b.x,P)?-1:1);
 const names=new Map(),name=n=>{const r=ruleFor(n);if(r.length>1&&!names.has(r))names.set(r,{n,c:0});return names.get(r)};
 for(const r of mine.a||[])if(r[0]==='=')name(r.slice(1));if(mine.t&&!/^(List|Path) \d+$/.test(mine.t))name(mine.t);
 for(const y of linkable)if(y.in&&y.x.g.t&&!/^(List|Path) \d+$/.test(y.x.g.t)){const m=name(y.x.g.t);if(m){m.n=y.x.g.t;m.c++}}
 const chip=(r,l,c)=>`<label class="chip"><input type="checkbox" data-rule="${esc(r)}" ${mine.a?.includes(r)?'checked':''}><span>${l}${c===undefined?'':`<small>${c}</small>`}</span></label>`,n=f=>linkable.filter(y=>y.in&&y.x.to.f===f).length;
 const row=y=>{const i=linkable.indexOf(y),{x}=y;return`<div class="pick"><label><input type="checkbox" data-pick="${i}"><span><b>${ICONS[x.to.f]}${esc(fullName(x.to,x.g))}</b><small>${esc(whereList(x.to).split(' › ').slice(0,-1).join(' › '))}</small></span><small>${sizeOf(x.g,P)}</small></label><label class="sub"><input type="checkbox" data-sub="${i}" ${y.sub?'checked':''}>Also the lists inside its items</label></div>`};
 const inside=linkable.filter(y=>y.in),other=linkable.filter(y=>!y.in),top=[...names].sort((a,b)=>(mine.a?.includes(b[0])||0)-(mine.a?.includes(a[0])||0)||b[1].c-a[1].c).slice(0,8);
 openDlg(`<form data-stay id="linkform"><h2>Link lists and paths</h2><p class="mute">Their items show here, and still live where they are.</p>
 <h3>Always include, inside ${esc(t)}</h3><div class="chips">${chip('*l','Every list',n('l'))}${chip('*w','Every path',n('w'))}${top.map(([r,m])=>chip(r,'Named '+esc(short(m.n)),m.c)).join('')}</div><p class="mute">New ones join by themselves. Untick any below to leave it out.</p>
 <h3>One by one</h3>${inside.map(row).join('')||`<p class="mute">There are no other lists or paths inside ${esc(t)} yet.</p>`}
 ${other.length?`<details ${other.some(y=>y.hand)?'open':''}><summary>From elsewhere<small>${other.length}</small></summary>${other.map(row).join('')}</details>`:''}
 <div class="btns"><button type="button" data-do="closedlg">Cancel</button><button class="main">Done</button></div></form>`);syncPicks()}
/* Tick what the rules take in, and remember what was chosen or left out by hand. */
function syncPicks(){
 const on=rulesOn(),box=i=>$(`#linkform [data-pick="${i}"]`);
 for(const y of linkable){y.auto=y.in&&on.some(r=>fits(y.x,r));y.on=y.auto?!y.skip:y.hand}
 const deep=linkable.filter(y=>y.on&&y.sub);
 for(const y of linkable)if(!y.on&&!y.auto&&deep.some(d=>d!==y&&isInside(y.x,d.x.to,lists))){y.auto=true;y.on=!y.skip}
 linkable.forEach((y,i)=>{const b=box(i);b.checked=y.on;b.closest('.pick').classList.toggle('nosub',!y.on||y.in&&on.includes('*l'))})}
function pickChanged(t){
 if(t.dataset.pick){const y=linkable[t.dataset.pick];if(y.auto)y.skip=!t.checked;else{y.hand=t.checked;y.skip=false}}
 else if(t.dataset.sub)linkable[t.dataset.sub].sub=t.checked;
 syncPicks()}
function saveLinks(){
 const at=curPlace(),f=ui.kind,on=linkable.filter(y=>y.on),always=rulesOn(),to=l=>l.map(y=>y.x.to),had=isLinked(waysNow()[way]);$('#dlg').close();
 if(!on.length&&!always.length&&!had)return;
 turnTo(()=>{const v=getAt(at),t=on[0]?.x.g.t||always.length===1&&always[0][0]==='='&&always[0].slice(1),same=t&&on.every(y=>y.x.g.t&&ruleFor(y.x.g.t)===ruleFor(t));
  if(!v?.[f]?.length){setAt(at,{...v,[f]:[{s:[],t:same?t:KIND[f]+' 1'}]});way=0}
  linkLists({...at,f},way,to(on.filter(y=>!y.auto)),{always,deep:to(on.filter(y=>y.sub)),except:to(linkable.filter(y=>y.auto&&y.skip))});return true});
 still();toast(on.length?`Showing ${count(on.length,on.every(y=>y.x.to.f==='w')?'linked path':'linked list')}.`:always.length?'It will fill itself.':'No longer linked.',true)}
const still=()=>{$('#main').classList.add('still');render()};
/* Put an item somewhere in a list or path on this page. The page stays where it is. */
function moveRowTo(from,to,n){
 const name=getAt(from).t,was=waysNow()[way],stay=samePlace({...from,path:from.path.slice(0,-1)},to)&&from.path.at(-1).slice(0,2).join()===[to.f,to.i].join();
 const hit=turnTo(()=>moveInto(from,to,n));if(!hit)return void toast('That is inside the thing you’re moving.');
 if(was.t){const i=waysNow().findIndex(p=>p.t===was.t);if(i>=0)way=i}
 still();if(!stay){const{row,...g}=hit;toast(`Moved to ${short(fullName(g))}.`,true)}return hit}
/* The same for those who would rather not drag: every list on this page, or any other. */
let moving1=null;
function moveDlg(from){
 const l=from.path.at(-1),own=waysNow().map((g,i)=>({to:{...curPlace(),f:ui.kind,i},g})),all=[...own,...shownNow().filter(x=>x.to)].filter(x=>!(samePlace({...from,path:from.path.slice(0,-1)},x.to)&&x.to.f===l[0]&&x.to.i===l[1])&&!isWithin(x.to,from));
 moving1={from,all};
 openDlg(`<form data-stay><h2>Move ${esc(short(getAt(from).t))} to…</h2><div class="turns">${all.map((x,n)=>`<button type="button" style="${paintOf(x.to)}" data-do="moveto" data-v="${n}">${ICONS[x.to.f]}<span><b>${esc(fullName(x.to,x.g))}</b><small>${count(x.g.s.length,x.to.f==='w'?'stage':'item')}</small></span></button>`).join('')}<button type="button" data-do="moveto" data-v="any">${ICONS.turn}<span><b>Somewhere else…</b><small>Any list or path you have</small></span></button></div><div class="btns"><button type="button" class="bare" data-do="moveto" data-v="del">Delete it</button><button type="button" class="bare" data-do="closedlg">Cancel</button></div></form>`)}
function setRows(list,tag,draw=true){
 mark(tag&&tag+curTag());
 const p=[...waysNow()];p[way]={...p[way],s:list};list=p.filter(holds);
 setCur({...cur(),[ui.kind]:list});save();if(draw){$('#main').classList.add('still');drawMain()}}
function setWays(w,tag){mark(tag&&tag+curTag());setCur({...cur(),[ui.kind]:w});save()}
/* A new list or path has a name from the start, ready to be typed over. */
function newWay(){const w=waysNow(),name=KIND[ui.kind]+' ';let n=w.length+1;while(w.some(p=>p.t===name+n))n++;
 setWays([...w,{t:name+n,s:[]}]);way=w.length;draft='';$('#main').classList.add('still');drawMain();$('#wayname').focus();$('#wayname').select()}
function openItems(f,n=0){way=n;addIn='';ui.kind=f;ui.page='items';draft='';sheet(false);render();$('#main').scrollTop=0;if(!rowsNow().length)$('#newitem').focus()}
function moveRow(from,to){const l=[...rowsNow()];if(to<0||to>=l.length||to===from)return false;l.splice(to,0,...l.splice(from,1));setRows(l);return true}
function addRows(lines){const l=lines.map(t=>t.trim().slice(0,400)).filter(Boolean).map(t=>({t}));if(!l.length)return;draft='';
 const w=ui.kind==='w',was=rowsNow();if(w&&!was.length)l[0].h=1; // a new path starts where you are
 setRows([...was,...l]);$('#newitem').focus();$('#additem').scrollIntoView({block:'nearest'})}
function drawMain(){
 within=feelingsWithin();held=holders();lists=listPlaces();
 const m=$('#main'),keep=m.contains(document.activeElement)&&document.activeElement.classList.contains('sq');
 m.innerHTML=(placing&&ui.page==='chart'?`<div class="link placing"><span>Tap a square for <b>${esc(getAt(placing).t||'your item')}</b></span><button data-do="stopplacing">Cancel</button></div>`:'')+(saveOk?'':'<p class="link">This browser is blocking storage, so changes will be lost when you close the page. Download them from Files and backup to keep them.</p>')+
  (ui.page==='chart'?drawChart():ui.page==='items'?drawItems():ui.page==='calling'?drawCalling():ui.page==='inbox'?drawThoughts():ui.page==='loose'?drawLoose():ui.page==='project'?drawProject():drawList());
 if(keep)m.querySelector(`[data-pos="${sel}"]`)?.focus({preventScroll:true});
}
function drawTree(){
 const tree=(x,d)=>{const ks=[...kids(x.id),...all().filter(y=>held.get(y.id)?.c===x.id)],shut=ui.folded.includes(x.id);
  return`<div class="row ${ui.page==='chart'&&ui.chart===x.id?'on':''}" style="padding-left:${Math.min(d,7)*13}px">${ks.length?`<button class="tw" data-do="fold" data-id="${x.id}" aria-label="${shut?'Expand':'Collapse'}" aria-expanded="${!shut}">${shut?'▸':'▾'}</button>`:'<span class="tw"></span>'}<button class="go" data-do="go" ${isTop(x)&&!held.has(x.id)?'data-drag="chart"':''} data-id="${x.id}"><span class="dot" style="--c:${x.parent?colour(x.parent.c,x.parent.k):colour(x.id,'g')}"></span><span>${esc(nameOf(x.id))}</span></button></div>`+(shut?'':ks.map(k=>tree(k,d+1)).join(''))};
 $('#tree').innerHTML=all().filter(x=>isTop(x)&&!x.p).map(x=>tree(x,0)).join('');
 $('#projects').innerHTML=S.projects.map(p=>{const mine=all().filter(x=>isTop(x)&&x.p===p.id),n=S.inbox.filter(v=>v.p===p.id).length,shut=ui.folded.includes(p.id);
  return`<div class="row ${ui.page==='project'&&project===p.id?'on':''}">${mine.length?`<button class="tw" data-do="fold" data-id="${p.id}" aria-label="${shut?'Expand':'Collapse'}" aria-expanded="${!shut}">${shut?'▸':'▾'}</button>`:'<span class="tw"></span>'}<button class="go" data-do="project" data-id="${p.id}"><span class="pdot" style="--c:${p.color}"></span><span>${esc(p.name||'Untitled project')}</span><small>${n||''}</small></button></div>`+(shut?'':mine.map(x=>tree(x,1)).join(''))}).join('');
 $('#nav').innerHTML=`<div class="row ${ui.page==='inbox'?'on':''}"><button class="go" style="padding-left:10px" data-do="page" data-v="inbox"><span class="dot o"></span><span>Loose thoughts</span><small>${S.inbox.filter(v=>!v.p).length||''}</small></button></div><div class="row ${ui.page==='calling'?'on':''}"><button class="go" style="padding-left:10px" data-do="page" data-v="calling"><span class="navic">${FEEL[1]}</span><span>What’s calling me</span><small>${felt(1).length||''}</small></button></div>`;
 $('#hz').innerHTML=S.horizons.map(h=>`<div class="row ${ui.page==='hz'&&ui.hz===h.id?'on':''}"><button class="go" style="padding-left:10px" data-do="hz" data-id="${h.id}"><span class="dot o" style="--c:${h.color}"></span><span>${esc(h.name)}</span><small>${inHorizon(h.id).length||''}</small></button></div>`).join('');
}
function preview(k,on){
 const c=ui.chart,i=+k[1],hue=on?colour(c,'p'+i):colour(c,k);let r='';
 for(let y=0;y<9;y++)for(let x=0;x<9;x++){
  const mid=x>2&&x<6&&y>2&&y<6,core=x===4&&y===4,b=(y/3|0)*3+(x/3|0),n=(y%3)*3+x%3;
  const mineMid=on&&k[0]==='a'&&mid&&n===RING[k[2]],mineOut=on&&k[0]==='a'&&b===RING[k[2]];
  const f=core||(on&&mid)?hue:'var(--line)';
  r+=`<rect x="${x*9+(x/3|0)*2}" y="${y*9+(y/3|0)*2}" width="8" height="8" rx="1" fill="${f}" ${on&&mid&&!core&&!mineMid?'opacity=".55"':''} ${mineOut||mineMid?'stroke="var(--ink)" stroke-width="1.4"':''}/>`;
 }
 return`<svg viewBox="-1 -1 87 87" aria-hidden="true">${r}</svg>`;
}
let more=false,shown=''; // Extra options start closed on every square
const addWays=v=>['l','w'].map(f=>`<button data-do="items" data-v="${f}" ${v[f]?'data-n="new"':''} class="add">${ICONS[f]}${v[f]?'Another':'Add a'} ${KIND[f].toLowerCase()}</button>`).join('');
/* A list or path as seen from its square: enough to recognise it, and a way in. */
const stageOf=l=>{const at=hereIn(l);return at<0?count(l.length,'stage'):`${at+1} of ${l.length}`};
const allIn=p=>[...p.s,...shownIn(p,lists).flatMap(x=>x.g?.s||[])];
function glance(f,all,kind=f){
 const w=f==='w';
 if(all.length>1)return`<div class="drill glance"><h2>${ICONS[f]}${KIND[f]}s<small>${all.length}</small></h2><div class="ways">${all.map((p,i)=>`<button data-do="items" data-v="${f}" data-n="${i}"><b>${p.f?FEEL[p.f]:''}${esc(wayName(p,i,f))}</b><small>${w&&!isLinked(p)?stageOf(p.s):sizeOf(p,lists)}</small><span>${esc(w&&!isLinked(p)?p.s[hereIn(p.s)]?.t||p.s[0]?.t||'No stages yet':allIn(p).slice(0,3).map(x=>x.t).filter(Boolean).join(', ')||'Nothing here yet')}</span></button>`).join('')}</div></div>`;
 if(w&&isLinked(all[0]))return glance('l',all,'w');
 const p=all[0],l=w?p.s:allIn(p),at=w?hereIn(l):-1,from=w?Math.max(0,Math.min(at-1,l.length-3)):0,show=l.slice(from,from+3);
 return`<div class="drill glance ${w?'path':''}"><h2>${ICONS[kind]}${esc(p.t||KIND[kind])}${p.f?FEEL[p.f]:''}<small>${w?(at<0?'':'Stage ')+stageOf(l):count(l.length,'item')}</small></h2><ul>${show.map((i,n)=>`<li class="${w?n+from<at?'past':n+from===at?'here':'':''}">${esc(i.t||i.n||'')}</li>`).join('')}</ul><button class="main" data-do="items" data-v="${kind}">Open ${KIND[kind].toLowerCase()}</button></div>`}
/* Where the feelings inside a square come from, each one a way straight to it. Closed until asked for. */
let insideOpen=false;
function insideList(all){
 const order=[...ASKS,3,6];if(!all.length)return'';
 return`<details id="inside" ${insideOpen?'open':''}><summary>Felt inside<small>${order.map(n=>{const m=all.filter(f=>f.n===n).length;return m?`<span title="${FEELINGS[n]}">${FEEL[n]}${m}</span>`:''}).join('')}</small></summary>
 ${order.flatMap(n=>all.filter(f=>f.n===n)).map(e=>placeRow(e,e.t,`<span class="ok" title="${FEELINGS[e.n]}">${FEEL[e.n]}</span>`)).join('')}</details>`}
function drawPanel(){
 const p=$('#panel');
 p.hidden=ui.page!=='chart'||ui.view==='read';$('#app').style.gridTemplateColumns=p.hidden&&innerWidth>1120?'256px minmax(0,1fr)':'';
 if(p.hidden){p.innerHTML='';if(ui.page!=='loose')shown='';return}
 const c=ui.chart,k=keyAt(sel),v=cell(c,k),list=chartsAt(c,k),x=S.charts[c];
 const chartFirst=k==='g'||list.length>0||!v.l&&!v.w; // the way into a chart steps back when there is only a list or path
 if(shown!==c+k){shown=c+k;more=insideOpen=false}
 const has=[v.n&&'notes',S.horizons.find(h=>h.id===v.h)?.name].filter(Boolean).join(', ');
 const where=k==='g'?'Centre of this chart':k[0]==='p'?`${term(k)} ${+k[1]+1} of 8`:`${term(k)} in ${text(c,'p'+k[1])||term('p')+' '+(+k[1]+1)}`;
 let d='';
 if(k==='g')d=x.parent?`<button data-do="up">Go up to ${esc(nameOf(x.parent.c))}</button>`:held.has(c)?`<button data-do="jump" ${attrs(held.get(c))}>Go back to “${esc(getAt(held.get(c)).t||'its item')}”</button>`:'';
 else{
  const outer=k[0]==='a',begun=outer&&roomIn(c,k),open=list.map(o=>`<button class="main" data-do="go" data-id="${o.id}">Open its chart</button>`).join('');
  const why=outer?'This square moves to the centre, with eight squares of its own around it.':wantLink?'This 3×3 becomes the new centre. Text stays shared between both charts.':'Only this square moves to the new centre. The rest starts blank.';
  d=`<div class="drill"><h2>Go deeper</h2>${open||(begun&&!begun.make?`<button class="main" data-do="drill">Open its chart</button>`:`${outer?'':`<label class="check"><input type="checkbox" id="wantlink" ${wantLink?'checked':''}>Link this 3×3 to the new centre</label>`}
   <div class="pre">${preview(k,!outer&&wantLink)}<small>${why}</small></div><button class="main" data-do="drill" data-v="${wantLink?'block':'goal'}">Open as a new chart</button>`)}</div>`;
 }
 // The area an outer square belongs to is a chart too, but a different one, so it is kept apart and named.
 const area=k[0]==='a'&&text(c,'p'+k[1]).trim(),areaBtn=area?`<div class="btns" style="justify-content:flex-start"><button data-do="zoom">Open the “${esc(area.length>26?area.slice(0,25)+'…':area)}” chart</button></div>`:'';
 const inProject=k==='g'&&isTop(x)?projectPick(x.p):'';
 const free=!v.t&&S.inbox.length?`<label>Place something loose here<select id="place"><option value="">Choose one</option>${S.inbox.map(t=>`<option value="${t.id}">${esc(t.t||'(no title)')}</option>`).join('')}</select></label>`:'';
 p.innerHTML=`<div class="phead"><h3>${esc(where)}</h3><button id="shut" class="bare" data-do="shut">Close</button></div>
 <textarea id="title" rows="2" maxlength="400" aria-label="Text" placeholder="${k==='g'?'What is this chart about?':'Write a thought'}">${esc(v.t||'')}</textarea>${feelRow('feel',v.s,'this square')}${insideList(k==='g'?[]:[...within(c,k).values()])}${linkList(v,true)}${['l','w'].map(f=>v[f]?glance(f,v[f]):'').join('')}${chartFirst?d:''}
 <details id="more" ${more?'open':''}><summary>Extra options${has?`<small>${esc(has)}</small>`:''}</summary><div class="btns" style="justify-content:flex-start">${addWays(v)}${extraBtns}</div>${chartFirst?'':d}${areaBtn}${free}${inProject}
 <label>Notes<textarea id="notes" rows="4" maxlength="20000" placeholder="Why it matters, what it looks like, open questions">${esc(v.n||'')}</textarea></label>
 ${horizonPick(v.h)}
 ${colourPick(v,colour(c,k),k[0]==='p'?' for this 3×3':'')}
 <div class="btns" style="justify-content:flex-start"><button data-do="clear" ${Object.keys(v).length?'':'disabled'}>Clear square</button>${k==='g'?'':'<button data-do="move">Move</button>'}<button data-do="delchart">Delete chart</button></div></details>`;
}
function render(anim){
 if(!Object.hasOwn(S.charts,ui.chart)){ui.chart=all().find(x=>!x.parent)?.id;sel=40}
 if(!ui.chart){ui.chart=make(null,'none').id;save()}
 if(!['loose','items'].includes(ui.page)){loose='';deep=[]}
 if(loose&&!looseItem(loose)){loose='';deep=[];ui.page='inbox'}
 findDeep();if(ui.page==='loose'&&!loose&&!deep.length)ui.page='chart';
 if(ui.page==='project'&&!projectOf(project))ui.page='chart';
 if(placing&&(getAt(placing)?.t||'')!==placing.t)placing=null;
 const r=document.documentElement,p=S.prefs;
 r.style.setProperty('--r',SHAPES[p.shape]+'px');r.style.setProperty('--ts',SIZES[p.size]);
 if(p.look==='System')delete r.dataset.look;else r.dataset.look=p.look.toLowerCase();
 $('#main').classList.toggle('still',!anim);
 drawMain();drawTree();drawPanel();showStatus();saveUi();
}
/* Redraw after a change from elsewhere without disturbing someone who is typing. */
function refresh(){
 const a=document.activeElement,id=a?.id,at=a?.selectionStart,to=a?.selectionEnd,box=/^(INPUT|TEXTAREA)$/.test(a?.tagName);
 render();
 if(!id||!box||$('#dlg').open)return;
 const n=document.getElementById(id);if(n&&n!==document.activeElement){n.focus({preventScroll:true});try{n.setSelectionRange(at,to)}catch{}}
}

/* ---------- Actions ---------- */
let toastT;
function toast(msg,undo,open){const t=$('#toast');t.innerHTML=`<span>${esc(msg)}</span>${open?`<button ${typeof open==='string'?`data-do="go" data-id="${open}"`:`data-do="jump" ${attrs(open)}`}>Open</button>`:''}${undo?'<button data-do="undo">Undo</button>':''}`;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,undo||msg.length>60?10000:4500)}
function ask(title,body,buttons){return new Promise(done=>{const d=$('#dlg');if(d.open)d.close()
 d.innerHTML=`<form method="dialog"><h2>${esc(title)}</h2><p>${esc(body)}</p><div class="btns">${buttons.map(([v,l,c])=>`<button value="${v}" class="${c||''}">${l}</button>`).join('')}</div></form>`;
 d.returnValue='';let answered=false;const end=v=>{if(!answered){answered=true;done(v)}};
 d.firstChild.onsubmit=e=>{e.preventDefault();d.close();end(e.submitter?.value||'')};d.oncancel=()=>end('');d.showModal()})}
const sheet=on=>document.body.classList.toggle('sheet',on);
function go(id,pos=40,from=.94){$('#toast').hidden=true;ui.chart=id;ui.page='chart';sel=pos;wantLink=S.prefs.linkDefault;document.body.classList.remove('nav');sheet(false);$('#main').style.setProperty('--from',from);render(true);$('#main').scrollTop=0}
function select(pos,open=true){sel=pos;$('#main').classList.add('still');wantLink=S.prefs.linkDefault;drawMain();drawPanel();if(open){sheet(true);$('#toast').hidden=true}$(`#main [data-pos="${pos}"]`)?.scrollIntoView({block:'nearest',inline:'nearest'})}
/* Move the 3×3 view to another 3×3, growing out of the square that was tapped. */
function look(b){
 const out=b===4,i=out?sel/9|0:b,s=$('#main').style;sel=out?36+i:b*9+4;if(out&&i===4)sel=40;
 s.setProperty('--from',out?1.12:.8);s.setProperty('--at',`${i%3*50}% ${(i/3|0)*50}%`);
 sheet(false);render(true);$(`#main [data-pos="${sel}"]`)?.focus({preventScroll:true})}
function edit(patch,tag){mark(tag&&tag+curTag());$('#main').classList.add('still');setCur({...cur(),...patch});save();if(ui.page!=='loose'||!tag)drawMain();drawTree()}
/* An item and the chart it opens into keep one name, until someone gives them different ones. */
function follow(id,was,t){const x=S.charts[id];if(x&&!x.parent&&(x.cells.g?.t||'')===(was||'')){x.cells.g=only({...x.cells.g,t});save()}}
function retitle(t){
 const v=cur(),h=ui.page==='chart'&&keyAt(sel)==='g'&&held.get(ui.chart);edit({t},'t');
 if(v.x)follow(v.x,v.t,t);else if(h){const i=getAt(h);if((i.t||'')===(v.t||'')){setAt(h,only({...i,t}));save()}}}
function addLink(t){
 t=t.trim();if(!/^[a-z][a-z0-9+.-]*:/i.test(t)||/^[^/]+:\d/.test(t))t='https://'+t;
 let u='';try{const x=new URL(t);if(x.hostname.includes('.')||x.hostname==='localhost')u=x.href}catch{}
 if(!tidyLinks([u]).length)return void($('#linkmsg').textContent='That doesn’t look like a web address. Try something like example.com.');
 $('#dlg').close();edit({u:tidyLinks([...cur().u||[],u])});drawPanel()}
/* ---------- Turning things into other things ---------- */
const linkedNo='It shows items from other lists. Unlink those first.';
function turnDlg(){
 const at=curPlace(),v=cur(),item=deep.length>0,k=keyAt(sel),o=[],name=t=>`“${t.length>30?t.slice(0,29)+'…':t}”`;let title;
 if(ui.page==='items'){
  const f=ui.kind,g=waysNow()[way],r=canUnfold(at,f,way),a=KIND[f].toLowerCase(),b=f==='l'?'path':'list';title=name(wayName(g,way));
  o.push(['group','A '+b,f==='l'?'The items become stages, in the same order.':'The stages become items, in the same order.',ICONS[f==='l'?'w':'l'],g.s.length||isLinked(g)?'':`This ${a} is empty.`]);
  o.push(['unfold','A chart',`Each ${f==='l'?'item':'stage'} becomes a square inside ${v.t?name(v.t):'this'}.`,ICONS.full,isLinked(g)?linkedNo:r.ok?'':!r.n?`This ${a} is empty.`:r.free===8?`It has ${r.n} ${f==='l'?'items':'stages'}, and a chart has room for 8.`:`It has ${count(r.n,f==='l'?'item':'stage')}, and ${v.t?name(v.t):'this'} has only ${count(r.free,'free square')} inside.`]);
 }else{
  title=v.t?name(v.t):'this';const chart=item?S.charts[v.x]:null,sq=!item&&!loose;
  if(sq&&k==='g'){title='this chart';const x=S.charts[ui.chart],h=held.get(ui.chart),to=x.parent?`in ${name(text(x.parent.c,x.parent.k)||'its square')}`:h?`in ${name(getAt(h).t||'its item')}`:'in Loose thoughts',none=EIGHT.some(i=>filled(cell(ui.chart,'p'+i))||hasInside(ui.chart,'p'+i))?'':'This chart is empty.';
   o.push(['chart-l','A list',`The eight areas become items ${to}, each with its own squares as a list.`,ICONS.l,none],['chart-w','A path',`The eight areas become stages ${to}, each with its own squares as a list.`,ICONS.w,none]);
  }else{
   const none=filled(v)||sq&&hasInside(ui.chart,k)?'':'There is nothing here yet.';
   if(item||loose)o.push(['square','A square in a chart','You choose the square next.',ICONS.one,none]);
   if(loose&&!item)o.push(['whole','A chart','It becomes the centre of a new chart.',ICONS.full,none]);
   o.push(['item',item?'An item in another list or path':'An item in a list or path','You choose which one next.',ICONS.l,none]);
   if(item||!loose)o.push(['loose','A loose thought','It waits in Loose thoughts, with everything in it.',NOTE,none]);
   if(chart||sq&&hasInside(ui.chart,k))o.push(['in-l','Only what’s inside: a list','The squares inside it become items.',ICONS.l,''],['in-w','Only what’s inside: a path','The squares inside it become stages.',ICONS.w,'']);
  }}
 openDlg(`<form data-stay><h2>Turn ${esc(title)} into…</h2><div class="turns">${o.map(([a,l,say,icon,no])=>`<button type="button" data-do="become" data-v="${a}" ${no?'disabled':''}>${icon}<span><b>${l}</b><small>${esc(no||say)}</small></span></button>`).join('')}</div><div class="btns"><button type="button" class="bare" data-do="closedlg">Cancel</button></div></form>`);
}
function become(a){
 $('#dlg').close();const at=curPlace(),done=(p,say)=>{if(p)visit(p);toast(say,true)},f=a.slice(-1);
 if(a==='group'){const n=turnTo(()=>[turnGroup(at,ui.kind,way)])[0];openItems(ui.kind==='l'?'w':'l',n);return toast(`Now a ${KIND[ui.kind].toLowerCase()}.`,true)}
 if(a==='unfold'){const[c,k]=turnTo(()=>unfold(at,ui.kind,way));go(c,posOf(k));return toast('Now a chart.',true)}
 if(a==='square')return startPlacing();
 if(a==='whole')return DO.t2chart({dataset:{id:loose}});
 if(a==='item')return pickList(at);
 if(a==='loose')return done({loose:turnTo(()=>toLoose(at))},'Now a loose thought.');
 const id=a.startsWith('chart')?ui.chart:deep.length?cur().x:'';
 done(turnTo(()=>id?foldChart(id,f):foldInside(at.c,at.k,f)),`Now a ${KIND[f].toLowerCase()}.`);
}
/* Reading has no panel to write in, so step out of it first. */
function toEdit(){if(ui.view==='read'){ui.view=innerWidth<700?'one':'full';render()}}
function writeHere(){toEdit();sheet(true);const t=$('#title');t.focus();t.setSelectionRange(t.value.length,t.value.length)}
async function drill(mode){
 const c=ui.chart,k=keyAt(sel);
 if(k==='g')return;
 const r=await attempt(async()=>k[0]==='a'?makeOwn(c,k).id:make({c,k},mode).id);
 if(r)go(r);else render();
}
async function copy(t,ok){try{await navigator.clipboard.writeText(t);toast(ok)}catch{toast('Copying was blocked. Select the text and copy it by hand.')}}
const outline=c=>[`# ${nameOf(c)}`,...EIGHT.flatMap(i=>{const a=EIGHT.map(j=>text(c,'a'+i+j)).filter(Boolean),p=text(c,'p'+i);return p||a.length?['',`## ${p||term('p')+' '+(i+1)}`,...a.map(t=>'- '+t)]:[]})].join('\n');

const DO={
 nav(){document.body.classList.toggle('nav')},shut(){sheet(false)},
 undo(){$('#toast').hidden=true;step(past,future)},redo(){step(future,past)},
 go(b){go(b.dataset.id)},up(){const p=S.charts[ui.chart].parent;go(p.c,posOf(p.k,true),1.06)},
 fold(b){const i=b.dataset.id;ui.folded=ui.folded.includes(i)?ui.folded.filter(x=>x!==i):[...ui.folded,i];drawTree();saveUi()},
 page(b){ui.page=b.dataset.v;document.body.classList.remove('nav');sheet(false);render()},
 hz(b){ui.hz=b.dataset.id;ui.page='hz';document.body.classList.remove('nav');sheet(false);render()},
 items(b){openItems(b.dataset.v,+b.dataset.n||0);if(b.dataset.n==='new')newWay()},
 way(b){way=+b.dataset.v;draft='';$('#main').classList.add('still');drawMain();$(`[data-do=way][data-v="${way}"]`)?.focus()},
 newway(){newWay()},
 linklists(){linkDlg()},
 unlinklist(b){const x=shownNow()[b.dataset.v],at=ownTo(),id=x.id;
  turnTo(()=>{const e=x.auto||x.deep?nameLists([x.to]):[],v=getAt(at);setAt(at,{...v,[at.f]:v[at.f].map((g,i)=>{if(i!==way)return g;const{r=[],a,d=[],e:out=[],...y}=g;return{...y,...tidyShows({r:r.filter(q=>q!==id),a,d:d.filter(q=>q!==id),e:[...out,...e]})}})});dropIds();return true});
  still();toast('No longer shown here. The list itself is unchanged.',true)},

 loose(b){openLoose(b.dataset.id)},
 /* Back from an item to the list it is in. One left completely empty is taken out. */
 closeloose(){
  if(!deep.length){const p=cur().p;if(p)openProject(p);else DO.page({dataset:{v:'inbox'}});return}
  const[f,i,n]=deep.at(-1).at,at=curPlace();if(!filled(cur())){setAt(at,null);save()}
  deep=deep.slice(0,-1);openItems(f,i);$('#i'+n)?.closest('li').scrollIntoView({block:'nearest'})},
 climb(b){const v=+b.dataset.v;if(!v&&!loose){deep=[];return DO.closeitems()}deep=deep.slice(0,v);ui.page='loose';render();$('#main').scrollTop=0},
 itemopen(b){const p=curPlace();visit({...p,path:[...p.path,[ui.kind,way,+b.dataset.v]]})},
 itemdrop(){const at=curPlace(),[f,i]=deep.at(-1).at,had=S.charts[cur().x];mark();setAt(at,null);save();deep=deep.slice(0,-1);openItems(f,i);toast(had?'Deleted. Its chart is still in the menu, under Charts.':'Deleted.',true)},
 itemchart(){mark();const v=cur(),x=make(null,'none');x.cells.g=only({t:v.t});if(loose&&looseItem(loose).p)x.p=looseItem(loose).p;if(!x.cells.g.t)x.cells.g={t:'Untitled'};setCur({...v,x:x.id});save();go(x.id)},
 addlink(){openDlg('<form data-stay id="newlink"><h2>Add a URL</h2><input id="linkurl" type="text" inputmode="url" autocapitalize="none" autocomplete="off" spellcheck="false" maxlength="2000" aria-label="URL" placeholder="example.com/page"><p id="linkmsg" class="mute" role="status">It opens in a new tab.</p><div class="btns"><button type="button" data-do="closedlg">Cancel</button><button class="main">Add</button></div></form>');$('#linkurl').focus()},
 unlink(b){const n=+b.dataset.v;edit({u:cur().u.filter((_,i)=>i!==n)});drawPanel();toast('Link removed.',true)},
 turn(){turnDlg()},become(b){become(b.dataset.v)},
 newkind(b){newKind=b.dataset.v;const t=$('#newthought').value;$('#main').classList.add('still');drawMain();$('#newthought').value=t;$('#newthought').focus()},
 placeloose(){startPlacing()},
 stopplacing(){const p=placing;placing=null;visit(p)},
 project(b){openProject(b.dataset.id)},newproject(){newProject()},
 unproject(b){setProject(b.dataset.id,'');toast('Taken out of the project.',true)},
 delproject(){const p=projectOf(project);mark();S.projects=S.projects.filter(x=>x!==p);for(const x of[...S.inbox,...all()])if(x.p===p.id)delete x.p;ui.page='inbox';save();render();toast('Project deleted. Everything in it was kept.',true)},
 closeitems(){if(loose||deep.length){ui.page='loose';render();$('#main').scrollTop=0;return}more=false;$('#panel').scrollTop=0;go(ui.chart,sel,1.06);sheet(true)},
 here(b){const n=+b.dataset.v,was=hereIn(rowsNow());setRows(rowsNow().map(({h,...i},j)=>j===n&&n!==was?{...i,h:1}:i));$(`[data-do=here][data-v="${n}"]`)?.focus()},
 itemmove(b){const n=+b.dataset.v,w=waysNow(),from=rowAt(ownTo(),n);if(w.length===2&&!isLinked(w[way]))return void moveRowTo(from,{...ownTo(),i:1-way});moveDlg(from)},
 movelinked(b){moveDlg(placeOf(b.dataset))},
 moveto(b){const{from,all}=moving1,v=b.dataset.v;$('#dlg').close();if(v==='any')return pickList(from);
  if(v==='del'){mark();setAt(from,null);save();still();return toast('Deleted.',true)}moveRowTo(from,all[v].to)},
 addhere(b){const x=shownNow()[b.dataset.v],key=JSON.stringify(x.to);addIn=addIn===key?'':key;still();$('#addin')?.focus()},
 itemdel(b){const n=+b.dataset.v;setRows(rowsNow().filter((_,j)=>j!==n));toast('Removed.',true)},
 dropitems(){const f=KIND[ui.kind];setWays(waysNow().filter((_,i)=>i!==way));dropIds();save();way=Math.max(0,way-1);$('#main').classList.add('still');drawMain();toast(f+' deleted.',true)},
 words(){ui.words=!ui.words;render();$('#words').focus({preventScroll:true})},
 view(b){ui.view=b.dataset.v;if(ui.view==='read')sheet(false);render()},
 block(b){look(+b.dataset.v)},
 pick(b){select(posOf(b.dataset.k,true))},
 jump(b){visit(placeOf(b.dataset))},
 linkhelp(){linkHelp()},
 async relink(b){if($('#dlg').open)$('#dlg').close();const id=ui.chart,j=S.charts[id].parent.k,m=b.dataset.v,r=await attempt(()=>relink(id,m));
  if(r&&r!==id){go(r,posOf('p'+j[2],true));toast('The parent’s 3×3 is now the centre. Your squares moved into the 3×3 selected here.',true)}else{render();if(r&&!ui.words)toast(shares(S.charts[id]))}},
 drill(b){return drill(b.dataset.v)},
 async zoom(){const k=keyAt(sel),c=ui.chart,had=chartsAt(c,'p'+k[1]).find(b=>b.link==='block'),r=had?had.id:await attempt(()=>blockChart(c,+k[1]));if(r)go(r,posOf('p'+k[2],true))},
 colour(b){edit({c:b.dataset.v});drawPanel()},
 feel(b){const n=+b.dataset.v;edit({s:cur().s===n?0:n});drawPanel();$(`[data-do=feel][data-v="${n}"]`).focus({preventScroll:true})},
 wayfeel(b){const n=+b.dataset.v;setWays(waysNow().map((p,i)=>i===way?{...p,f:p.f===n?0:n}:p));$('#main').classList.add('still');drawMain();$(`[data-do=wayfeel][data-v="${n}"]`).focus({preventScroll:true})},
 clear(){edit({t:'',n:'',h:'',c:'',s:0,l:[],w:[],u:[]});drawPanel()},
 new(b){mark();const x=make(null,'none');if(b?.dataset.p)x.p=b.dataset.p;save();go(x.id);writeHere()},
 async delchart(){const id=ui.chart,n=under(id).length,p=S.charts[id].parent,h=held.get(id);
  if(!await ask(`Delete “${nameOf(id)}”?`,n?`This also deletes ${n} nested ${n===1?'chart':'charts'}. Squares shared with a parent stay there.`:'Squares shared with a parent stay there.',[['','Cancel'],['y','Delete chart','main']]))return;
  mark();const gone=new Set([id,...under(id)]);for(const i of gone)delete S.charts[i];eachPlace(v=>eachItem(v,i=>{if(gone.has(i.x))delete i.x}));save();
  if(h)visit(h);else if(p)go(p.c,posOf(p.k,true));else{ui.chart='';render()}toast('Chart deleted.',true)},
 copyout(){copy(outline(ui.chart),'Outline copied.')},
 tdel(b){const p=looseItem(b.dataset.id).p;if(p){project=p;ui.page='project'}else ui.page='inbox';mark();S.inbox=S.inbox.filter(t=>t.id!==b.dataset.id);save();render();toast('Deleted.',true)},
 t2chart(b){mark();const t=S.inbox.find(t=>t.id===b.dataset.id),x=make(null,'none');{const{id,p,...v}=t;x.cells.g=v;if(p)x.p=p}S.inbox=S.inbox.filter(y=>y!==t);save();go(x.id)},
 settings(){settings()},files(){filesDlg()},saving(){savingDlg();if(link.on&&link.kind==='drive'&&status==='ok')findHome().catch(()=>{})},
 async pickplace(){await sync();drive.signIn(link.account,true).catch(trouble)},
 backhome(){return settleIn('root')},
 install(){install()},
 search(){openSearch()},hit(b){jumpTo(hits[+b.dataset.v])},
 closedlg(){$('#dlg').close()},
 flag(b){mark();S.prefs[b.dataset.k]=!S.prefs[b.dataset.k];save();render();settings()},
 pref(b){mark();S.prefs[b.dataset.k]=b.dataset.v;save();render();settings()},
 hadd(){mark();S.horizons.push({id:uid(),name:'New horizon',color:'#7a7484'});save();render();settings()},
 hdel(b){mark();const id=b.dataset.id;S.horizons=S.horizons.filter(h=>h.id!==id);for(const x of all())for(const[k,v]of Object.entries(x.cells))if(v.h===id){delete v.h;if(!Object.keys(v).length)delete x.cells[k]}
  for(const v of S.inbox)if(v.h===id)delete v.h;eachPlace(v=>eachItem(v,i=>{if(i.z===id)delete i.z}));
  if(ui.hz===id&&ui.page==='hz')ui.page='chart';save();render();settings()},
 move(){if(ui.view==='one'&&keyAt(sel)[0]==='p'&&(sel/9|0)!==4)look(4);moving=sel;sheet(false);toast('Now tap the square to swap with or put this one inside.')},
 pickswap(){doSwap()},pickin(){doInside()},picked(b){settleDrop(carry.to.pick[+b.dataset.v][3])},
 download(){const a=document.createElement('a'),d=new Date();a.href=URL.createObjectURL(zip(toFiles().values()));
  a.download=`netacha-${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}.zip`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)},
 add(){bring(false)},replace(){bring(true)},
 connect(b){return connect(b.dataset.v)},
 reconnect(){return connect(link.kind)},
 syncnow(){return sync()},
 disconnect(){link.on=false;saveLink();if(link.kind==='drive')drive.forget();setStatus('off');savingDlg()},
 async forgetall(){
  if(!await ask('Clear this browser?',link.on||link.kind?'This removes your charts from this browser only. Files already saved elsewhere stay where they are, but any change not saved there yet is lost.':'Your charts are saved only in this browser, so this deletes them for good. Download them first if you want to keep them.',[['','Cancel'],['y','Clear this browser','main']]))return;
  link={files:{}};clearTimeout(timer);for(const k of[DATA,VIEW,LINK,DATA+'.unreadable'])localStorage.removeItem(k);await drive.forget();await folder.forget();location.reload()}
};
const openDlg=h=>{document.body.classList.remove('nav');const d=$('#dlg'),y=d.scrollTop;d.innerHTML=h;if(!d.open)d.showModal();d.scrollTop=y};
function settings(){const p=S.prefs;
 openDlg(`<form data-stay><h2>Customise</h2>
 <div><h3>Colours</h3>${Object.entries(PALETTES).map(([n,c])=>`<button type="button" class="pal" data-do="pref" data-k="palette" data-v="${n}" aria-pressed="${p.palette===n}"><b>${n}</b>${c.map(h=>`<i style="--c:${h}"></i>`).join('')}</button>`).join('')}</div>
 ${[['shape','Squares',Object.keys(SHAPES)],['size','Text size',Object.keys(SIZES)],['look','Appearance',['System','Light','Dark']]].map(([k,l,o])=>`<div><h3>${l}</h3><div class="seg">${o.map(v=>`<button type="button" data-do="pref" data-k="${k}" data-v="${v}" aria-pressed="${p[k]===v}">${v}</button>`).join('')}</div></div>`).join('')}
 <label class="check"><input type="checkbox" id="linkdefault" ${p.linkDefault?'checked':''}>Link the 3×3 by default when opening a square</label>
 <label class="check"><input type="checkbox" id="readfirst" data-do="flag" data-k="readFirst" ${p.readFirst?'checked':''}>Open for reading when I come back</label>
 <div><h3>What to call things</h3><div class="three">${[['g','Centre'],['p','The eight around it'],['a','The outer 64']].map(([k,l])=>`<label>${l}<input id="term-${k}" data-term="${k}" maxlength="30" value="${esc(p.terms[k])}"></label>`).join('')}</div></div>
 <div><h3>Horizons</h3>${S.horizons.map(h=>`<div class="hz"><input type="color" id="hc-${h.id}" data-hc="${h.id}" aria-label="Horizon colour" value="${h.color}"><input id="hn-${h.id}" data-hn="${h.id}" aria-label="Horizon name" maxlength="60" value="${esc(h.name)}"><button type="button" class="bare" data-do="hdel" data-id="${h.id}">Remove</button></div>`).join('')}<button type="button" style="margin-top:8px" data-do="hadd">Add horizon</button></div>
 <div class="btns"><button type="button" class="main" data-do="closedlg">Done</button></div></form>`)}
function filesDlg(){incoming=[];
 openDlg(`<form data-stay><h2>Files and backup</h2>
 <div><h3>Download</h3><p>Every chart as a Markdown file, in one ZIP. They open in any notes app or text editor.</p><p style="margin-top:8px"><button type="button" class="main" data-do="download">Download my charts</button></p></div>
 <div><h3>Bring charts in</h3><label>Markdown files, a ZIP from this app, or an older backup<input type="file" id="bfile" multiple accept=".md,.zip,.json,text/markdown,application/zip,application/json"></label>
 <label style="margin-top:12px">Or paste a chart or backup<textarea id="btext" rows="3" spellcheck="false"></textarea></label><p id="bmsg" role="status" style="margin-top:8px"></p></div>
 <div class="btns"><button type="button" data-do="closedlg">Close</button><button type="button" data-do="replace">Replace mine</button><button type="button" data-do="add">Add to mine</button></div></form>`)}
let incoming=[];
/* An older backup is one JSON object; turn it into the same files as everything else. */
function asFiles(name,t){
 if(!t.trim().startsWith('{'))return[{name,text:t}];
 const mine=S;try{setS(normalise(JSON.parse(t)));return[...toFiles().values()]}finally{setS(mine)}
}
function bring(replace){
 let list;
 try{const t=$('#btext').value;list=[...incoming,...(t.trim()?asFiles('Pasted chart.md',t):[])].map((f,i)=>({rid:'i'+i,rev:'',...f,p:parseFile(f.name,f.text)})).filter(f=>f.p)}catch{list=[]}
 if(!list.some(f=>f.p.id)){$('#bmsg').textContent='No charts found. Chart files start with a line that says “harada: chart”.';return}
 mark();
 if(replace)setS({...S,charts:{},inbox:[],projects:[]});
 else{
  list=list.filter(f=>f.p.key!=='@settings');
  if(list.some(f=>S.charts[f.p.id])){const m={};for(const{p}of list)if(p.id)m[p.id]=uid();
   for(const{p}of list)if(p.id){p.key=p.id=m[p.id];if(p.parentId)p.parentId=m[p.parentId]||''}
   for(const{p}of list)for(const v of[...Object.values(p.cells||{}),...p.key==='@thoughts'?p.list:[]])eachItem(v,i=>{if(m[i.x])i.x=m[i.x]});
   const gs=[],gm={};for(const{p}of list)for(const v of[...Object.values(p.cells||{}),...p.key==='@thoughts'?p.list:[]])eachGroup(v,g=>gs.push(g));
   for(const g of gs)if(g.id)g.id=gm[g.id]??=uid();for(const g of gs)for(const f of['r','d','e'])if(g[f])g[f]=g[f].map(x=>gm[x]||x)}
 }
 reconcile(list);save();$('#dlg').close();
 const first=list.find(f=>S.charts[f.p.id]&&!S.charts[f.p.id].parent)||list.find(f=>S.charts[f.p.id]);
 go(first.p.id);toast(replace?'Charts replaced.':'Charts added.',true);
}

/* ---------- Saving to Google Drive or a folder ---------- */
let link={files:{}},status='off',problem='',busy=false,again=false,timer,moving=null,composing=false;
const readLink=()=>{try{const l=JSON.parse(store.load(LINK));if(l&&typeof l.files==='object')link=l}catch{}};
const saveLink=()=>{try{store.save(LINK,JSON.stringify(link))}catch{}};
const place=()=>link.kind==='folder'?`the folder “${folder.label()||link.label||'charts'}”`:'Google Drive';
const said=()=>({off:'Saved in this browser',ok:'Saved to '+place(),busy:'Saving…',offline:'Offline. Will save later',ask:'Reconnect to '+place(),error:'Not saved to '+place()})[status];
const G='<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59A14.5 14.5 0 0 1 9.77 24c0-1.59.27-3.14.76-4.59l-7.98-6.19A23.99 23.99 0 0 0 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const me=()=>{const on=link.on&&link.kind==='drive';
 return on?`<button id="me" data-do="saving" title="${esc(link.account)}" aria-label="Signed in as ${esc(link.account)}. Account and saving"><b>${esc((link.name||link.account)[0].toUpperCase())}</b>${link.photo?`<img src="${esc(link.photo)}" alt="" referrerpolicy="no-referrer">`:''}</button>`
  :`<button id="me" data-do="${link.on?'saving':'connect'}" data-v="drive" title="Sign in with Google" aria-label="Sign in with Google">${G}</button>`};
document.addEventListener('error',e=>{if(e.target.matches?.('#me img'))e.target.remove()},true); // offline: the initial shows instead
const chip=()=>status==='ask'?'<button class="main" data-do="reconnect">Reconnect</button>':status==='error'?'<button data-do="saving">Not saved</button>':'';
function showStatus(){const e=$('#saved');if(e){e.textContent=said();e.dataset.s=status}}
function setStatus(s,msg=''){const was=status;status=s;problem=msg;showStatus();if((was==='ask'||was==='error'||s==='ask'||s==='error')&&was!==s)refresh();if($('#dlg').open&&$('#where'))savingDlg()}
function soon(){if(!link.on)return;clearTimeout(timer);timer=setTimeout(sync,2500)}
async function sync(){
 clearTimeout(timer);if(!link.on)return;
 if(busy){again=true;return}
 if(composing)return soon();
 busy=true;
 try{
  if(link.kind==='folder'&&!await folder.ready())return setStatus('ask');
  if(link.kind==='drive'&&!navigator.onLine)return setStatus('offline');
  setStatus('busy');
  const go=async()=>{
   readLink();if(!link.on)return;
   if(link.kind==='drive'){await drive.use(link.account);const p=drive.person();if(p&&(p.photo!==link.photo||p.name!==link.name)){link.photo=p.photo;link.name=p.name;saveLink();refresh()}}
   await runSync(link.kind==='folder'?folder.io:drive.io,link,{save:saveLink,onPull(changed){keep();if(changed){letGo();if(joinRings())save();past=[];future=[];$('#toast').hidden=true;refresh()}}});
  };
  await(navigator.locks?navigator.locks.request('harada',go):go()); // one tab at a time
  setStatus(link.on?'ok':'off');
 }catch(e){
  if(e instanceof drive.NeedsSignIn||e.name==='NotAllowedError')setStatus('ask');
  else if(!navigator.onLine)setStatus('offline');
  else{console.error(e);setStatus('error',e.name==='NotFoundError'?'The folder can’t be found. It may have been moved or deleted.':e.message)}
 }finally{busy=false;if(again){again=false;soon()}}
}
async function connect(kind){
 const back=link.on&&link.kind===kind&&status==='ask';
 try{
  if(kind==='drive')await drive.signIn(back&&link.account); // with the server this leaves the page; see arrived()
  else if(!(back&&await folder.allow()))await folder.pick();
  await connected(kind);
 }catch(e){trouble(e)}
}
function trouble(e){if(e.name==='AbortError')return;problem=e.message;if($('#dlg').open&&$('#where'))savingDlg();else toast(e.message)}
async function connected(kind){
 const account=kind==='drive'?await drive.account():'folder';
 if(kind==='drive'&&link.kind==='drive'&&link.account!==account&&!isExample()){
  const a=await ask('This is a different Google account',`The charts in this browser were saved with ${link.account}. What should happen to them in ${account}?`,[['','Cancel'],['fresh','Leave them out'],['add','Add them','main']]);
  if(!a){await drive.forget();return setStatus(link.on?'ask':'off')}
  if(a==='fresh'){setS({...example(),prefs:S.prefs});past=[];future=[];keep();ui.chart=''}
 }
 link=link.kind===kind&&link.account===account?{...link,on:true}:{on:true,kind,account,files:{}};
 link.label=kind==='folder'?folder.label():account;saveLink();
 render();await sync();
 if(status==='ok')toast('Connected. Your charts now save to '+place()+'.');
}
/* Back from Google's sign-in page. */
async function arrived(result,into){
 history.replaceState(null,'',location.pathname);
 if(result==='unpicked'){sync();return toast('No folder was chosen, so nothing moved.')}
 try{await drive.prepare();if(result!=='ok')throw Error(drive.PROBLEMS[result]||drive.PROBLEMS.failed);await connected('drive')}catch(e){setStatus(link.on?'ask':'off');return trouble(e)}
 if(into&&link.on)await settleIn(into)
}
async function settleIn(id){
 try{await drive.moveTo(id);await findHome();toast(link.home?`Your charts now save in “${link.home}”.`:'Your charts now save in My Drive.')}
 catch(e){trouble(e.status?Error('Google would not move the folder. You can drag the Netacha folder anywhere in Google Drive yourself, and the app will still find it.'):e)}
}
async function findHome(){const h=await drive.home();if(h!==link.home){link.home=h;saveLink();if($('#dlg').open&&$('#where'))savingDlg()}}
/* A small picture of a whole chart. `lit` squares are shared, `ring` is where the other chart starts from. */
function mini(lit,ring){let r='';
 for(let b=0;b<9;b++)for(let i=0;i<9;i++){const n=b*9+i,x=(b%3)*29+(i%3)*9,y=(b/3|0)*29+(i/3|0)*9;
  r+=`<rect x="${x}" y="${y}" width="8" height="8" rx="1.5" class="${lit(n)?'lit':n===ring?'ring':''}"/>`}
 return`<svg viewBox="-1 -1 86 86" aria-hidden="true">${r}</svg>`}
function linkHelp(){
 const id=ui.chart,x=S.charts[id];if(!x?.parent)return;
 const{c,k}=x.parent,at=posOf(k,true),b=at/9|0,area=text(c,'p'+k[1])||'that area';
 const rows=[
  ['none','Separate','Two independent charts. Changing one never changes the other. This one keeps a copy of whatever is shared now.',()=>false,()=>false],
  ['goal','Link centre','One square is shared. Change it in either chart and it changes in both. Everything around it belongs to this chart alone.',n=>n===at,n=>n===40],
  ['block','Link 3×3',`All nine squares are shared${k[0]==='a'?`, so the whole “${area}” 3×3 becomes the centre`:''}. Change any of them in either chart and it changes in both.`,n=>(n/9|0)===b,n=>(n/9|0)===4]];
 openDlg(`<form data-stay class="kinds" style="--c:${colour(c,k)}"><h2>How this chart connects</h2><p class="mute">Coloured squares are shared: the same text in both charts.</p>
 ${rows.map(([v,name,say,up,down])=>`<section class="${v===x.link?'now':''}"><h3>${ICONS[v]}${name}${v===x.link?'<small>In use</small>':''}</h3>
  <div class="pair"><figure>${mini(up,at)}<figcaption>${esc(nameOf(c))}</figcaption></figure><b aria-hidden="true">${v==='none'?'✕':'⇄'}</b><figure>${mini(down,40)}<figcaption>This chart</figcaption></figure></div>
  <p>${esc(say)}</p>${v===x.link?'':`<button type="button" data-do="relink" data-v="${v}">Use ${name}</button>`}</section>`).join('')}
 <div class="btns"><button type="button" data-do="closedlg">Done</button></div></form>`);$('#dlg').scrollTop=0}
function savingDlg(){
 if(!drive.mode)drive.prepare().then(()=>{if(drive.mode&&$('#dlg').open&&$('#where'))savingDlg()},()=>{});
 const on=link.on,when=link.last?new Date(link.last).toLocaleString([],{dateStyle:'medium',timeStyle:'short'}):'';
 const url=on&&link.kind==='drive'&&drive.folderLink();
 openDlg(`<form data-stay id="where"><h2>Where your charts are saved</h2>
 ${on?`<p>${link.kind==='drive'?`As Markdown files in the “Netacha” folder${link.home?` inside “${esc(link.home)}”`:''} in <b>${esc(link.account)}</b>’s Google Drive.`:`As Markdown files in ${esc(place())} on this computer.`} A copy stays in this browser so you can work offline.</p>
  <p class="mute">${esc(said())}${when?'. Last saved '+esc(when):''}</p>`
 :'<p>Only in this browser for now. Connect a place below and every chart is also kept there as a readable Markdown file.</p>'}
 ${problem?`<p role="alert"><b>${esc(problem)}</b></p>`:''}
 ${on?`<div class="btns" style="justify-content:flex-start">${status==='ask'?'<button type="button" class="main" data-do="reconnect">Reconnect</button>':'<button type="button" class="main" data-do="syncnow">Save now</button>'}${url?`<a class="btn" href="${url}" target="_blank" rel="noopener">Open the folder</a>`:''}<button type="button" data-do="disconnect">${link.kind==='drive'?'Sign out':'Disconnect'}</button></div>
 ${link.kind==='drive'&&status!=='ask'?`<div><h3>Where in your Drive</h3><p>${drive.mode==='server'?'Choose a folder on Google’s page, and your Netacha folder moves inside it. All your devices follow.':'Drag the Netacha folder anywhere in Google Drive. The app will still find it.'}</p>${drive.mode==='server'?`<div class="btns" style="justify-content:flex-start;margin-top:8px"><button type="button" data-do="pickplace">Choose a folder</button>${link.home?'<button type="button" data-do="backhome">Move to My Drive</button>':''}</div>`:''}</div>`:''}`
 :`<div><h3>Google Drive</h3><p>Use the same charts on your phone and computer. The app can only see files it created and a folder you choose, not the rest of your Drive.</p><p style="margin-top:8px"><button type="button" class="main" data-do="connect" data-v="drive" ${drive.mode?'':'disabled'}>Connect Google Drive</button></p>${drive.mode?'':'<p class="mute">Not available right now. If this is your site, see docs/setup.md to turn it on.</p>'}</div>
  ${folder.available?'<div><h3>A folder on this computer</h3><p>Works with Obsidian, Dropbox, Syncthing or anything else that uses files.</p><p style="margin-top:8px"><button type="button" data-do="connect" data-v="folder">Choose a folder</button></p></div>':''}`}
 <div class="btns" style="justify-content:space-between"><button type="button" class="bare" data-do="forgetall">Clear this browser</button><button type="button" data-do="closedlg">Done</button></div></form>`)}

/* ---------- Home screen ---------- */
let offer=null;
const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();offer=e});
addEventListener('appinstalled',()=>{offer=null;$('#install').hidden=true;toast('Netacha is on your home screen.')});
async function install(){
 document.body.classList.remove('nav');
 if(offer){const o=offer;offer=null;return void await o.prompt()}
 const ios=/iPhone|iPad/.test(navigator.userAgent);
 await ask('Add Netacha to your home screen',ios?'In Safari, tap the Share button, then Add to Home Screen.':'Open your browser’s ⋮ menu and choose “Add to Home screen” or “Install app”. You may need to scroll the menu. If it isn’t there, open this page in Chrome itself rather than inside another app.',[['','Got it','main']])}

/* ---------- Events ---------- */
// Selecting redraws the square, so browsers never fire dblclick on it; time the taps instead.
let tap={pos:-1,at:0},zoomed=-1e9;
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]');if(b)return void DO[b.dataset.do](b);
 const q=e.target.closest('.sq');if(!q)return;
 const pos=+q.dataset.pos;
 if(moving!==null){const from=moving;moving=null;$('#toast').hidden=true;const o=options(from,pos);if(any(o)||o.room){raise(from,0,0);if(lift){lift.over=pos;sqAt(pos).classList.add('over');return drop()}}if(from!==pos)toast('That square can’t go there.');return void select(pos,false)}
 if(e.timeStamp-zoomed<400)return; // the second half of a double tap lands on the 3×3 that just opened
 if(ui.view==='one'&&zooms(pos)){zoomed=e.timeStamp;tap={pos:-1,at:0};return look(pos-36)}
 if(placing)return void placeAt(pos);
 const twice=tap.pos===pos&&e.timeStamp-tap.at<400;
 tap={pos:twice?-1:pos,at:e.timeStamp};
 if(twice){const o=chartsAt(ui.chart,keyAt(pos));const v=cell(ui.chart,keyAt(pos));return void(o.length?go(o[0].id):v.l||v.w?(sel=pos,openItems(v.l?'l':'w')):writeHere())}
 select(pos);$(`#main [data-pos="${sel}"]`).focus({preventScroll:true});
});
document.addEventListener('toggle',e=>{if(e.target.id==='inside')insideOpen=e.target.open;if(e.target.id==='more'){more=e.target.open;if(more&&innerWidth<=1120)e.target.scrollIntoView({block:'start',behavior:'smooth'})}},true);
document.addEventListener('submit',e=>{if(e.target.id==='linkform'){e.preventDefault();return saveLinks()}if(e.target.className==='addin'){e.preventDefault();const to=placeOf(e.target.dataset);if(turnTo(()=>addTo(to,[$('#addin').value]))){still();$('#addin')?.focus()}return}if(e.target.id==='newlink'){e.preventDefault();return addLink($('#linkurl').value)}if(e.target.id==='newproj'){e.preventDefault();const n=$('#projname').value.trim();if(n)addProject(n);return}if(e.target.id==='additem'){e.preventDefault();return addRows([$('#newitem').value])}if('stay'in e.target.dataset)return e.preventDefault();if(e.target.id!=='addthought')return;e.preventDefault();const t=$('#newthought').value.trim(),p=e.target.dataset.p,id=uid();if(!t)return;mark();S.inbox.unshift({id,t,...(p?{p}:{})});save();if(newKind!=='t'){loose=id;deep=[];return openItems(newKind)}render();$('#newthought').focus()});
document.addEventListener('input',e=>{const t=e.target,d=t.dataset;
 if(t.id==='title')retitle(t.value);
 else if(t.id==='newitem')draft=t.value;
 else if(t.id==='wayname'){const w=waysNow();setWays(w.map((p,i)=>i===way?{...p,t:t.value}:p),'way'+way);const b=$(`[data-do=way][data-v="${way}"]`);if(b)b.querySelector('span').textContent=wayName({t:t.value.trim()},way)}
 else if(d.item){const n=+t.id.slice(1),was=rowsNow()[n];setRows(rowsNow().map((i,j)=>j===n?{...i,[d.item]:t.value}:i),d.item+n,false);if(d.item==='t'&&was.x)follow(was.x,was.t,t.value)}
 else if(t.id==='notes')edit({n:t.value},'n');
 else if(t.id==='anycolour')edit({c:t.value},'c');
 else if(t.id==='find')showHits()
 else if(t.id==='pname'){mark('pn'+project);projectOf(project).name=cleanName(t.value).replace(/["\\]/g,'');save();drawTree()}
 else if(t.id==='pcolour'){mark('pc'+project);projectOf(project).color=t.value;save();drawTree()}
 else if(d.term){mark('term'+d.term);S.prefs.terms[d.term]=t.value.trim()||defaults().prefs.terms[d.term];save();render()}
 else if(d.hn||d.hc){mark('h'+(d.hn||d.hc));const h=S.horizons.find(x=>x.id===(d.hn||d.hc));if(d.hn)h.name=cleanName(t.value);else h.color=t.value;save();render()}
});
document.addEventListener('change',async e=>{const t=e.target;
 if(t.id==='horizon')edit({[deep.length?'z':'h']:t.value});
 else if(t.dataset.item){const full=i=>i.t?.trim()||i.n?.trim()||i.l||i.w||i.u||i.x;if(rowsNow().some(i=>!full(i))){const l=rowsNow().filter(full);setTimeout(()=>{if(ui.page==='items')setRows(l,'tidy')})}}
 else if(t.closest('#linkform'))pickChanged(t);
 else if(t.id==='wantlink'){wantLink=t.checked;drawPanel();$('#wantlink').focus()}
 else if(t.id==='linkdefault'){mark();S.prefs.linkDefault=wantLink=t.checked;save();render()}
 else if(t.id==='place'&&t.value){const c=ui.chart,k=keyAt(sel);turnTo(()=>{plant(takeAway({loose:t.value}),c,k);return true});render()}
 else if(t.id==='inproject'){const at=loose||ui.chart;if(t.value==='+'){t.value=(looseItem(at)||S.charts[at]).p||'';newProject(at)}else setProject(at,t.value)}
 else if(t.id==='addchart'&&t.value)setProject(t.value,project)
 else if(t.id==='bfile'){
  incoming=[];const m=$('#bmsg');
  try{for(const f of t.files)incoming.push(...(/\.zip$/i.test(f.name)?await unzip(f):asFiles(f.name,await f.text())));
   const n=incoming.filter(f=>parseFile(f.name,f.text)?.id).length;m.textContent=n?`${n} ${n===1?'chart':'charts'} ready.`:'No charts found in there.'}
  catch{incoming=[];m.textContent='That file could not be read.'}
 }
});
document.addEventListener('paste',e=>{ // a pasted list becomes one item per line
 if(e.target.id!=='newitem')return;const l=e.clipboardData.getData('text/plain').split(/\r?\n/).filter(x=>x.trim());
 if(l.length>1){e.preventDefault();addRows(l.map(x=>x.replace(/^\s*(?:[-*•+]|\d+[.)])\s+(?:\[[ x]\]\s+)?/i,'')))}});
/* ---------- Dragging things into things ----------
   Rows go by their handle at once. List tabs, loose items and charts in the menu go with a mouse, or after a short hold on a touch screen.
   Over the edge of a row a line shows where it will land; over the middle it goes inside. A label says which before letting go. */
let carry=null;
const short=t=>{t=(t||'').trim()||'Untitled';return`“${t.length>28?t.slice(0,27)+'…':t}”`};
const placeOfRow=li=>li.closest('#rows')?rowAt(ownTo(),+li.dataset.n):placeOf(li.dataset);
/* What letting go here would do: {el, cls, say, run}, or null for nothing. */
function landing(d,x,y){
 const e=document.elementFromPoint(x,y),li=e?.closest?.('#rows li,.linked li'),tab=e?.closest?.('[data-do=way]'),inn='into';if(!e)return null;
 if(d.kind==='row'){
  const{from,name}=d,own=ownTo(),mine=!!d.el.closest('#rows'),[f0,i0,n0]=from.path.at(-1),up={...from,path:from.path.slice(0,-1)},same=to=>samePlace(up,to)&&to.f===f0&&to.i===i0;
  const into=(el,to,say)=>same(to)||isWithin(to,from)?null:{el,cls:inn,say:say||'Move to '+short(fullName(to)),run:()=>moveRowTo(from,to)};
  if(li){const at=placeOfRow(li),[f,i,n]=at.path.at(-1),to={...at,path:at.path.slice(0,-1),f,i},r=li.getBoundingClientRect(),q=(y-r.top)/r.height,t=getAt(at)?.t;if(isWithin(at,from))return null;
   if(q>.28&&q<.72){const one=KIND[f].toLowerCase(),has=getAt(at)[f];
    return{el:li,cls:inn,say:'Put inside or swap',pick:[
     [INTO,'Put inside '+short(t),has?`Goes at the end of its ${one}`:`Makes it a ${one} of its own`,()=>nested(()=>nestIn(from,at,f),name,t)],
     [SWAP,'Swap places','',()=>{if(turnTo(()=>swapItems(from,at))){still();toast('Swapped.',true)}else toast('One of these is inside the other.')}]]}}
   const k=n+(q>.5?1:0);if(same(to)&&(k===n0||k===n0+1))return null;
   return{el:li,cls:q>.5?'after':'before',say:same(to)?'Move here':'Move to '+short(fullName(to)),run:()=>moveRowTo(from,to,k)}}
  const box=e.closest('.linked[data-f]');if(box)return into(box,placeOf(box.dataset));
  if(!mine&&e.closest('#additem'))return into($('#additem'),own);
  if(tab)return into(tab,{...own,i:+tab.dataset.v},'Move to '+short(wayName(waysNow()[+tab.dataset.v],+tab.dataset.v)));
  const back=e.closest('.backto');if(mine&&back&&deep.length){const[f,i]=deep.at(-1).at,to={...own,path:own.path.slice(0,-1),f,i},t=cur().t;
   return{el:back,cls:inn,say:'Take out of '+short(t),run:()=>{if(turnTo(()=>intoGroup(from,to))){render();toast(`${short(name)} is out of ${short(t)}.`,true)}}}}
  return null}
 if(d.kind==='way'){
  const at=curPlace(),f=ui.kind,g=waysNow(),name=wayName(g[d.n],d.n),go=(j,m,t)=>()=>{const n=turnTo(()=>[nestGroup(at,f,d.n,j,m,name)])[0];way=n;render();toast(`${short(name)} is now inside ${short(t)}.`,true)};
  if(tab&&+tab.dataset.v!==d.n){const v=+tab.dataset.v,t=wayName(g[v],v);return{el:tab,cls:inn,say:'Put inside '+short(t),run:go(v,undefined,t)}}
  if(li?.closest('#rows')&&d.n!==way){const n=+li.dataset.n,t=rowsNow()[n].t;return{el:li,cls:inn,say:'Put inside '+short(t),run:go(way,n,t)}}
  return null}
 if(d.kind==='loose'){const q=e.closest('[data-drag=loose]');if(!q||q.dataset.id===d.id)return null;const t=q.children[1].textContent;
  return{el:q,cls:inn,say:'Put inside '+short(t),run:()=>nested(()=>nestIn({loose:d.id},{loose:q.dataset.id},'l'),d.name,t)}}
 const q=e.closest('#side [data-do=go],#side [data-do=project]');if(!q||q.dataset.id===d.id)return null;const id=q.dataset.id;
 if(q.dataset.do==='project')return S.charts[d.id].p===id?null:{el:q,cls:inn,say:'Put in '+short(projectOf(id).name),run:()=>{setProject(d.id,id);toast(`Now in ${short(projectOf(id).name)}.`,true)}};
 if(above(id).has(d.id))return null;
 const t=nameOf(id),full=!EIGHT.some(i=>isFree(id,'p'+i));
 return{el:q,cls:full?'':inn,say:full?`${short(t)} is full`:'Put inside '+short(t),run:full?()=>toast(`${short(t)} has no free area. Clear one of its eight first.`):()=>{if(turnTo(()=>nestChart(d.id,id))){render();toast(`${short(d.name)} is now inside ${short(t)}.`,true,id)}}}
}
function nested(fn,name,t){const hit=turnTo(fn);if(!hit)return;const{f,i,row,...to}=hit;render();toast(`${short(name)} is now inside ${short(t)}.`,true,to)}
function pickUp(){
 const{el,x,y}=carry,r=el.getBoundingClientRect(),g=el.cloneNode(true),b=document.createElement('div');
 for(const q of g.querySelectorAll('[id]'))q.removeAttribute('id');
 [...el.querySelectorAll('textarea')].forEach((t,n)=>{const c=document.createElement('p');c.textContent=t.value;g.querySelectorAll('textarea')[0].replaceWith(c)});
 b.className='carried';b.setAttribute('aria-hidden','true');b.style.cssText=`left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;${el.closest('[style*="--c"]')?.getAttribute('style')?.match(/--[ct]:[^;]+/g)?.join(';')||''}`;
 b.append(g,document.createElement('small'));document.body.append(b);
 Object.assign(carry,{on:true,g:b,r});el.classList.add('left');document.body.classList.add('lifting');$('#toast').hidden=true;document.activeElement?.blur?.();
 requestAnimationFrame(()=>b.classList.add('up'));carryTo(x,y);
 const roll=()=>{if(!carry?.on||carry.wait)return;const box=carry.kind==='chart'?$('#side'):$('#main'),m=box.getBoundingClientRect(),q=carry.at[1],step=q<m.top+50?-7:q>m.bottom-50?7:0;
  if(step&&carry.moved){const was=box.scrollTop;box.scrollTop+=step;if(box.scrollTop!==was)carryTo(...carry.at)}requestAnimationFrame(roll)};requestAnimationFrame(roll);
}
function carryTo(x,y){
 const d=carry;d.at=[x,y];d.g.style.translate=`${d.kind==='row'||d.r.width>innerWidth*.6?0:x-d.x}px ${y-d.y}px`;
 const l=landing(d,x,y);d.to?.el.classList.remove('into','before','after');d.to=l;if(l?.cls)l.el.classList.add(l.cls);
 const s=d.g.lastChild;s.textContent=l?.say||'';s.hidden=!l}
function putDown(ok){
 const d=carry;if(!d)return;
 if(ok&&d.on&&d.to?.pick&&d.el.isConnected){ // more than one thing could be meant: ask, holding it there
  const t=d.to.el.getBoundingClientRect();quiet=performance.now();d.wait=true;d.g.lastChild.hidden=true;d.g.style.translate=`0 ${t.top+t.height/2-d.r.top-d.r.height/2}px`;d.g.classList.add('rest');
  return choose(t,d.to.pick.map(([icon,l,s],n)=>`<button data-do="picked" data-v="${n}">${icon}<span>${esc(l)}${s?`<small>${s}</small>`:''}</span></button>`).join(''))}
 settleDrop(ok&&d.to?.run)}
function settleDrop(run){
 const d=carry;clearTimeout(d.timer);carry=null;if(!d.on)return;if(!d.el.isConnected)run=null;
 $('#pick')?.remove();quiet=performance.now();document.body.classList.remove('lifting');d.el.classList.remove('left');d.to?.el.classList.remove('into','before','after');
 const g=d.g,from=g.style.translate,end=(to,o)=>glide(g,[{translate:from,scale:1,opacity:1},{translate:to,...o}],240).then(()=>g.remove());g.lastChild.remove();
 if(!run)return void end('0 0',{scale:1,opacity:1});
 const l=d.to,t=l.el.getBoundingClientRect(),landed=run();
 if(l.cls==='into')end(`${t.left+t.width/2-d.r.left-d.r.width/2}px ${t.top+t.height/2-d.r.top-d.r.height/2}px`,{scale:.15,opacity:0});
 else{const n=landed&&[...document.querySelectorAll('#rows li,.linked li')].find(q=>samePlace(placeOfRow(q),rowAt(landed,landed.row)))?.getBoundingClientRect();if(n)end(`0 ${n.top-d.r.top}px`,{scale:1,opacity:.4});else g.remove()}
}
document.addEventListener('pointerdown',e=>{
 if(carry?.wait&&!e.target.closest('#pick')){putDown(false);return}
 if(carry||lift||e.button||!e.isPrimary)return;
 const grip=e.target.closest?.('.grip'),el=grip?grip.closest('li'):e.target.closest?.('[data-drag]');if(!el)return;
 carry={el,id0:e.pointerId,x:e.clientX,y:e.clientY,at:[e.clientX,e.clientY],touch:e.pointerType!=='mouse',...(grip?{kind:'row',from:placeOfRow(el),name:getAt(placeOfRow(el))?.t}:{kind:el.dataset.drag,n:+el.dataset.v,id:el.dataset.id,name:el.dataset.drag==='chart'?nameOf(el.dataset.id):el.children[1]?.textContent})};
 if(grip){e.preventDefault();grip.focus({preventScroll:true});carry.grip=true}
 else if(carry.touch)carry.timer=setTimeout(()=>{if(carry&&!carry.on){pickUp();navigator.vibrate?.(12)}},320)});
document.addEventListener('pointermove',e=>{const d=carry;if(!d||d.wait||e.pointerId!==d.id0)return;
 if(!d.on){const far=Math.hypot(e.clientX-d.x,e.clientY-d.y);
  if(d.touch&&!d.grip){if(far>10){clearTimeout(d.timer);carry=null}return} // moving first means scrolling
  if(far<5)return;pickUp()}
 d.moved=true;carryTo(e.clientX,e.clientY)});
document.addEventListener('pointerup',e=>{if(carry&&!carry.wait&&e.pointerId===carry.id0)putDown(true)});
document.addEventListener('pointercancel',e=>{if(carry&&!carry.wait&&e.pointerId===carry.id0)putDown(false)});
document.addEventListener('touchmove',e=>{if(carry?.on)e.preventDefault()},{passive:false});
document.addEventListener('contextmenu',e=>{if(carry?.touch&&e.target.closest('[data-drag]'))e.preventDefault()});
document.addEventListener('keydown',e=>{
 if(e.target.id==='wayname'&&e.key==='Enter'&&!e.isComposing){e.preventDefault();$('#newitem').focus();return}
 if(e.key==='Escape'&&carry?.on)return putDown(false);
 const grip=e.target.dataset?.grip,rowBox=e.target.dataset?.item;
 if(grip!==undefined&&/^Arrow(Up|Down)$/.test(e.key)){e.preventDefault();const to=+grip+(e.key==='ArrowUp'?-1:1);if(moveRow(+grip,to))$(`[data-grip="${to}"]`).focus();return}
 if(grip>0&&e.key==='ArrowRight'){e.preventDefault();const h=curPlace(),at=n=>({...h,path:[...h.path,[ui.kind,way,n]]}),l=rowsNow();nested(()=>nestIn(at(+grip),at(grip-1),ui.kind),l[grip].t,l[grip-1].t);$(`[data-grip="${grip-1}"]`)?.focus();return}
 if(rowBox==='t'&&e.key==='Enter'&&!e.isComposing){e.preventDefault();const n=$('#i'+(+e.target.id.slice(1)+1));(n||$('#newitem')).focus();return}
 const a=document.activeElement,typing=/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
 if(e.target.id==='find'&&!e.isComposing){
  if(/^Arrow(Up|Down)$/.test(e.key)&&hits.length){e.preventDefault();markHit((hitAt+(e.key==='ArrowUp'?-1:1)+hits.length)%hits.length)}
  else if(e.key==='Enter'){e.preventDefault();if(hits[hitAt])jumpTo(hits[hitAt])}
  return}
 if($('#dlg').open)return;
 if((e.ctrlKey||e.metaKey)&&/^k$/i.test(e.key)){e.preventDefault();return openSearch()}
 if((e.ctrlKey||e.metaKey)&&!typing&&/^[zy]$/i.test(e.key)){e.preventDefault();return void(e.shiftKey||/y/i.test(e.key)?DO.redo():DO.undo())}
 if(a.id==='title'&&ui.page==='loose'){if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();a.blur()}return}
 if(a.id==='title'&&!e.isComposing){
  if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();const order=[4,...RING],n=order.indexOf(sel%9)+1;
   if(n<9){select((sel/9|0)*9+order[n]);writeHere()}else a.blur();return}
  if(e.key==='Escape'){sheet(false);$(`#main [data-pos="${sel}"]`)?.focus();return}
 }
 if(typing||e.ctrlKey||e.metaKey||e.altKey)return;
 if(a.classList.contains('sq')){
  const mv={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[e.key];
  if(mv){e.preventDefault();const b=sel/9|0,i=sel%9,r=(b/3|0)*3+(i/3|0)+mv[0],c=b%3*3+i%3+mv[1];
   if(r>=0&&r<9&&c>=0&&c<9){select(((r/3|0)*3+(c/3|0))*9+r%3*3+c%3,false)}return}
  if(e.key==='Enter'){e.preventDefault();return writeHere()}
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();if(Object.keys(cell(ui.chart,keyAt(sel))).length){DO.clear();toast('Square cleared.',true)}return}
  if(e.key===' '){e.preventDefault();return void sheet(true)}
  if(e.key.length===1)return writeHere();
 }
 if(e.key==='/'){e.preventDefault();openSearch()}
 if(e.key==='Escape'){if(lift)return void(lift.done||(press=null,flyHome()));if(placing&&!$('#dlg').open)return DO.stopplacing();sheet(false);document.body.classList.remove('nav')}
});
/* ---------- Moving squares ----------
   Hold a square (or drag it with a mouse) and it lifts off the chart. Let go over another one to choose
   between swapping and putting it inside. Everything animates from where it really was. */
const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const EASE='cubic-bezier(.2,.8,.2,1)';
const glide=(el,frames,ms=300)=>calm()?Promise.resolve():el.animate(frames,{duration:ms,easing:EASE,fill:'both'}).finished.catch(()=>{});
const sqAt=pos=>$(`#main .sq[data-pos="${pos}"]`);
let press=null,lift=null,quiet=-1e9; // press: finger down, not yet moving. lift: a square in the air.

/* What dropping one position on another could do. */
function options(from,to){
 const c=ui.chart,a=keyAt(from),b=keyAt(to),o={};if(a===b)return o;
 if(canSwap(a,b))o.swap=true;
 else if(a[0]==='a'&&b[0]==='a'&&isFree(c,b)&&!isFree(c,a))o.move=true;
 if(canEnter(c,a,b))o.room=roomIn(c,b);
 return o}
const any=o=>o.swap||o.move||o.room&&!o.room.full;

function raise(from,x,y){
 $('#toast').hidden=true;
 const el=sqAt(from);if(!el)return;
 const r=el.getBoundingClientRect(),g=el.cloneNode(true);
 g.removeAttribute('data-pos');g.removeAttribute('role');g.setAttribute('aria-hidden','true');g.classList.remove('sel','twin');g.classList.add('ghost');
 const f=getComputedStyle(el);g.style.cssText+=`;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;font-size:${f.fontSize};border-radius:${f.borderRadius};padding:${f.padding}`;
 document.body.append(g);el.classList.add('gone');document.body.classList.add('lifting');
 lift={from,el,g,r,x,y,over:null,dx:0,dy:0};
 requestAnimationFrame(()=>g.classList.add('up'));
}
const shift=(dx,dy)=>{lift.dx=dx;lift.dy=dy;lift.g.style.translate=`${dx}px ${dy}px`};
function aim(x,y){
 const q=document.elementFromPoint(x,y)?.closest?.('#main .sq'),to=q?+q.dataset.pos:null;
 if(to===lift.over)return;
 $('.sq.over')?.classList.remove('over');lift.over=null;
 if(to!==null&&to!==lift.from){const o=options(lift.from,to);if(any(o)||o.room){q.classList.add('over');lift.over=to}}}
function hover(e){shift(e.clientX-lift.x,e.clientY-lift.y);aim(e.clientX,e.clientY)}
/* Put everything back exactly as it was, at once. */
function letGo(){clearTimeout(press?.timer);press=null;$('#pick')?.remove();if(!lift)return;
 lift.g.remove();lift.el.classList.remove('gone');$('.sq.over')?.classList.remove('over');document.body.classList.remove('lifting');lift=null}
async function flyHome(){const l=lift;$('#pick')?.remove();$('.sq.over')?.classList.remove('over');l.g.classList.remove('up','rest');l.g.style.translate='0 0';l.done=true;
 if(!calm())await new Promise(r=>setTimeout(r,240));if(lift===l)letGo()}

function drop(){
 const{from,over:to}=lift;if(to===null)return void flyHome();
 const o=options(from,to);
 if(!o.room)return void(o.swap?doSwap():doMove()); // an empty square: nothing to choose
 const t=sqAt(to).getBoundingClientRect(),name=text(ui.chart,keyAt(to)).trim(),{r,g}=lift;
 g.classList.add('rest');shift(t.left+t.width/2-r.left-r.width/2,t.top+t.height/2-r.top-r.height/2);
 const hint=o.room.full?'All eight squares in it are taken':o.room.make?'Makes it a chart of its own':'Goes in its next free square';
 choose(t,(o.swap?`<button data-do="pickswap">${SWAP}<span>Swap places</span></button>`:'')+
  `<button data-do="pickin" ${o.room.full?'disabled':''}>${INTO}<span>Put inside “${esc(name.length>28?name.slice(0,27)+'…':name)}”<small>${hint}</small></span></button>`)}
/* The small menu that asks what a drop should do, beside where it was dropped. */
function choose(t,html){
 const p=document.createElement('div');p.id='pick';p.setAttribute('role','dialog');p.setAttribute('aria-label','Swap or put inside');p.innerHTML=html;document.body.append(p);
 const w=p.offsetWidth,h=p.offsetHeight,m=10,below=t.bottom+m+h<innerHeight-m;
 p.style.left=Math.max(m,Math.min(innerWidth-w-m,t.left+t.width/2-w/2))+'px';p.style.top=(below?t.bottom+m:Math.max(m,t.top-h-m))+'px';
 p.style.transformOrigin=below?'50% 0':'50% 100%';
 glide(p,[{opacity:0,scale:.9,translate:`0 ${below?-8:8}px`},{opacity:1,scale:1,translate:'0 0'}],200);
 p.querySelector('button:enabled')?.focus({preventScroll:true})}
/* Which positions traded places, so each can slide from where it was. */
function traded(from,to){
 const a=keyAt(from),b=keyAt(to);
 if(a[0]==='a')return[[from,to]];
 const i=RING[a[1]],j=RING[b[1]];return[[36+i,36+j],...[0,1,2,3,4,5,6,7,8].map(n=>[i*9+n,j*9+n])]}
const slide=(pos,was)=>{const el=sqAt(pos);if(!el||!was)return;const n=el.getBoundingClientRect();
 el.style.zIndex=3;glide(el,[{translate:`${was.left-n.left}px ${was.top-n.top}px`,scale:`${was.width/n.width}`},{translate:'0 0',scale:'1'}],340).then(()=>{el.style.zIndex='';el.getAnimations().forEach(x=>x.cancel())})};
function doSwap(){
 const{from,over:to,g}=lift,pairs=traded(from,to),at=g.getBoundingClientRect();
 const was=new Map(pairs.flat().map(p=>[p,sqAt(p)?.getBoundingClientRect()]));letGo();was.set(from,at);
 if(!swap(from,to))return;
 for(const[p,q]of pairs){slide(q,was.get(p));slide(p,was.get(q))}}
async function doMove(){
 const{from,over:to,g}=lift,at=g.getBoundingClientRect(),c=ui.chart,a=keyAt(from),b=keyAt(to);letGo();
 if(!await attempt(()=>relocate(c,a,[c,b])))return render();
 sel=to;save();render();slide(to,at);toast('Square moved.',true)}
async function doInside(){
 const l=lift,{from,over:to,g}=l,c=ui.chart,a=keyAt(from),b=keyAt(to),said=text(c,a).trim(),into=text(c,b).trim();
 $('#pick').remove();l.done=true;
 let where=null;const ok=await attempt(async()=>where=await putInside(c,a,b));
 if(!ok){if(lift===l)letGo();return render()}
 const at=g.getBoundingClientRect();letGo();sel=to;save();render();
 // If its new square is on screen it flies there; otherwise it shrinks into the one that took it in.
 const seen=[...document.querySelectorAll('#main .sq')].find(q=>same(addr(c,keyAt(+q.dataset.pos)),addr(...where)));
 if(seen)slide(+seen.dataset.pos,at);
 else{document.body.append(g);
  const t=sqAt(to);if(t){const n=t.getBoundingClientRect();
   g.className=g.className.replace(/ up| rest/g,'');g.style.transition='none';
   const mid=(s,o)=>({translate:`${n.left+n.width/2-l.r.left-l.r.width/2}px ${n.top+n.height/2-l.r.top-l.r.height/2}px`,scale:s,opacity:o});
   glide(g,[{translate:`${at.left+at.width/2-l.r.left-l.r.width/2}px ${at.top+at.height/2-l.r.top-l.r.height/2}px`,scale:at.width/l.r.width,opacity:1},mid(.12,0)],320).then(()=>g.remove());
   glide(t,[{scale:1},{scale:1,offset:.45},{scale:1.09,offset:.7},{scale:1}],520).then(()=>t.getAnimations().forEach(x=>x.cancel()))}
  else g.remove()}
 toast(`“${said.length>30?said.slice(0,29)+'…':said}” is now inside “${into.length>30?into.slice(0,29)+'…':into}”.`,true,seen?'':where[0])}
function swap(from,to){const a=keyAt(from),b=keyAt(to);if(!canSwap(a,b))return false;
 mark();if(a[0]==='p')swapPillars(ui.chart,+a[1],+b[1]);else swapSquares(ui.chart,+a[1],+a[2],+b[2]);
 sel=to;save();render();toast('Squares swapped.',true);return true}

document.addEventListener('pointerdown',e=>{
 quiet=-1e9; // only the click that belongs to a drop is ignored, never the next tap
 if(lift&&!e.target.closest('#pick')){quiet=performance.now();if(!lift.done)flyHome();return}
 const q=e.target.closest?.('#main .sq');if(!q||e.button||!e.isPrimary||lift||moving!==null||placing||keyAt(+q.dataset.pos)==='g')return;
 press={id:e.pointerId,x:e.clientX,y:e.clientY,from:+q.dataset.pos,touch:e.pointerType!=='mouse'};
 if(press.touch)press.timer=setTimeout(()=>{const p=press;if(!p)return;raise(p.from,p.x,p.y);navigator.vibrate?.(12)},320)});
document.addEventListener('pointermove',e=>{
 if(!press||e.pointerId!==press.id)return;
 if(!lift){const far=Math.hypot(e.clientX-press.x,e.clientY-press.y);
  if(press.touch){if(far>10){clearTimeout(press.timer);press=null}return} // moving first means scrolling
  if(far<6)return;raise(press.from,press.x,press.y)}
 if(lift)hover(e)});
document.addEventListener('pointerup',e=>{if(!press||e.pointerId!==press.id)return;clearTimeout(press.timer);press=null;if(lift){quiet=performance.now();drop()}});
document.addEventListener('pointercancel',e=>{if(press&&e.pointerId===press.id){clearTimeout(press.timer);press=null;if(lift)flyHome()}});
document.addEventListener('touchmove',e=>{if(press&&lift)e.preventDefault()},{passive:false}); // no scrolling while carrying
document.addEventListener('contextmenu',e=>{if(e.target.closest('#main .sq')&&(lift||press?.touch))e.preventDefault()});
document.addEventListener('click',e=>{if(performance.now()-quiet<400&&!e.target.closest('#pick')){e.stopPropagation();e.preventDefault()}},true);
addEventListener('scroll',()=>{if(lift&&!press)letGo()},true);
addEventListener('resize',()=>{$('#app').style.gridTemplateColumns=$('#panel').hidden&&innerWidth>1120?'256px minmax(0,1fr)':''});

/* ---------- Start ---------- */
$('#side').innerHTML=`<section id="nav"></section>
<section><h3>Projects<button class="bare" data-do="newproject">New project</button></h3><div id="projects"></div></section>
<section><h3>Charts<button class="bare" data-do="new">New chart</button></h3><div id="tree"></div></section>
<section><h3 style="padding-bottom:8px">Horizons</h3><div id="hz"></div></section>
<section style="border-top:1px solid var(--line);padding-top:10px">
<button class="where" data-do="saving"><span class="dot o"></span><span id="saved"></span></button>
<div class="row"><button class="go" style="padding-left:10px" data-do="files">Files and backup</button></div><div class="row" id="install"><button class="go" style="padding-left:10px" data-do="install">Add to home screen</button></div><div class="row"><button class="go" style="padding-left:10px" data-do="settings">Customise</button></div>
<div class="row"><a class="go" style="padding-left:10px" href="about.html">About and privacy</a></div>
<p class="mute" style="padding:8px 10px">The first chart is an example. Edit it, or delete it and start your own.</p></section>`;
$('#install').hidden=!!installed();
hooks.ask=ask;
readLink();if(link.on)status='busy';
if(joinRings())save();
render();
if(notice)toast(notice);
addEventListener('compositionstart',()=>composing=true);addEventListener('compositionend',()=>composing=false);
const query0=new URLSearchParams(location.search),from=query0.get('google');
if(link.kind==='folder')await folder.restore();
if(from)arrived(from,query0.get('folder'));else sync();
document.addEventListener('visibilitychange',()=>sync());
addEventListener('online',()=>sync());
setInterval(()=>{if(!document.hidden&&status!=='ask')sync()},60000);
if('serviceWorker'in navigator&&isSecureContext)navigator.serviceWorker.register('sw.js').catch(()=>{});
