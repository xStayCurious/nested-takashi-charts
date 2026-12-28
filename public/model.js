// The data model: geometry, options, validation, and how nested charts share squares.
// Pure logic with no DOM or storage, so it also runs in Node for the tests.

export let S;
export const setS=v=>{S=v};
/* The interface supplies the question shown when linked squares disagree. */
export const hooks={ask:async()=>null};

/* ---------- Geometry ----------
   A chart stores 73 squares by key: g (goal), p0-p7 (pillars), a00-a77 (pillar, then square).
   The 9×9 grid shows each pillar twice, so 81 positions map onto those 73 keys. */
export const RING=[0,1,2,3,5,6,7,8], ringOf=n=>RING.indexOf(n);
export const keyAt=pos=>{const b=pos/9|0,i=pos%9;
  return b===4?(i===4?'g':'p'+ringOf(i)):i===4?'p'+ringOf(b):'a'+ringOf(b)+ringOf(i)};
export const posOf=(k,outer)=>k==='g'?40:k[0]==='p'?(outer?RING[k[1]]*9+4:36+RING[k[1]]):RING[k[1]]*9+RING[k[2]];
export const EIGHT=[0,1,2,3,4,5,6,7];

/* ---------- Options ---------- */
export const PALETTES={
 Origami:['#c2336b','#b94f10','#8a6700','#2e7d3e','#0f7b82','#2460bd','#6148b8','#7a5940'],
 Coast:['#1c6e8c','#2a7f7a','#4d7a4a','#8a6d2f','#a8543a','#8c4a63','#5a5695','#3a628f'],
 Orchard:['#a33b2e','#a85a1a','#7d6b12','#567226','#2f7550','#6b4a2f','#8b3f5e','#5e4b7d'],
 Ink:['#3c3944','#565161','#3c3944','#565161','#565161','#3c3944','#565161','#3c3944']};
/* How someone feels about a square (s) or a path (f): the pull they feel, not how far along they are. */
export const FEELINGS=['','Calling me','Reaching','At home','Needs care','Curious','Resting'];
const isFeeling=n=>Number.isInteger(n)&&n>0&&n<FEELINGS.length;
export const GOAL='#cf3420', SHAPES={Square:0,Soft:6,Round:16}, SIZES={Small:.88,Medium:1,Large:1.14};
/* Projects gather whole charts and loose items under one name. Both point to theirs with p. */
export const defaults=()=>({v:1,charts:{},inbox:[],projects:[],
 horizons:[{id:'h1',name:'This season',color:'#e0532f'},{id:'h2',name:'This year',color:'#d19a00'},{id:'h3',name:'Three to five years',color:'#2a8f86'},{id:'h4',name:'Lifelong',color:'#5b57c9'}],
 prefs:{palette:'Origami',shape:'Soft',size:'Medium',look:'System',linkDefault:true,readFirst:true,terms:{g:'Goal',p:'Pillar',a:'Square'}}});

/* ---------- Example ---------- */
export function example(){
 const s=defaults();
 const L=[['Health','Sleep like it matters|Walk every day|Strength twice a week|Cook simple food|Know my numbers|Less phone at night|Outdoors in all weather|Rest without guilt'],
 ['Craft','Finish what I start|Depth over breadth|Share work early|Find a mentor|Protect mornings|One signature project|Teach someone|Learn to say no'],
 ['Relationships','Call family often|Host people at home|Be on time|Listen before fixing|Repair quickly|Make one new friend|Keep traditions|Write real letters'],
 ['Money','Six months of runway|Spend on what lasts|Automate saving|Clear old debts|Understand investing|Give regularly|Know what is enough|Second income stream'],
 ['Home','A calm place|Room for a garden|Own fewer things|A proper desk|Fix, don’t replace|Know the neighbours|Music in the house|Choose where to settle'],
 ['Learning','Read widely|Speak a second language|Keep a notebook|Ask better questions|Take one course a year|Learn by building|Revisit the classics|Follow curiosity'],
 ['Adventure','One long trip a year|Walk a famous trail|See Japan|Swim in cold water|Travel alone once|Learn to sail|Small local trips|Say yes sooner'],
 ['Inner life','Quiet every morning|Know my values|Practise gratitude|Be kinder to myself|Yearly retreat|Make peace with doubt|Serve others|Laugh more']];
 const cells={g:{t:'A life that feels like my own'}};
 L.forEach(([p,a],i)=>{cells['p'+i]={t:p};a.split('|').forEach((t,j)=>cells['a'+i+j]={t})});
 [['a00','h1'],['a10','h1'],['a15','h3'],['a30','h2'],['a47','h3'],['a51','h2'],['a62','h3'],['a71','h4'],['a22','h4']].forEach(([k,h])=>cells[k].h=h);
 cells.a15.n='What would I want to be known for ten years from now?';
 const rows=(i,str)=>Object.fromEntries(str.split('|').map((t,j)=>['a'+i+j,{t}]));
 s.charts={life:{id:'life',parent:null,link:'none',cells},
  health:{id:'health',parent:{c:'life',k:'p0'},link:'block',cells:{...rows(0,'Dark, cool bedroom|Same wake time|No caffeine after noon|Wind-down ritual|Paper book in bed|Sunlight early|Lighter dinners|Protect weekends'),...rows(1,'Walk to think|Walk with a friend|Walk after meals')}},
  japan:{id:'japan',parent:{c:'life',k:'a62'},link:'goal',cells:{p0:{t:'Why I want to go'},p1:{t:'Language'},p2:{t:'Savings'},p3:{t:'Places'},p4:{t:'Who with'},a00:{t:'Slow down'},a01:{t:'See real craft'},a30:{t:'Kyoto in autumn'},a31:{t:'Naoshima'}}}};
 s.inbox=[{id:'t1',t:'What did I love doing at twelve?'},{id:'t2',t:'Work less in summer'}];
 return normalise(s);
}
export const isExample=()=>{const e=example();return JSON.stringify([S.charts,S.inbox,S.projects])===JSON.stringify([e.charts,e.inbox,e.projects])};

/* ---------- Validation: used for saved data and for imports ---------- */
export const HEX=/^#[0-9a-f]{6}$/i, ID=/^[a-z0-9]{1,40}$/i, KEY=/^(g|p[0-7]|a[0-7][0-7])$/;
export const cleanName=n=>n.replace(/[{}\n\r]/g,'');
export const str=(x,n)=>typeof x==='string'?x.slice(0,n):'';
/* Lists (l) and paths (w) are both arrays of {t:name, s:items}, an item being {t,n}. In a path, h:1 marks where the person is now. Blank rows are dropped. */
export function tidy(list,path){
 if(!Array.isArray(list))return[];let here=false;
 return list.filter(i=>i&&(str(i.t,400).trim()||str(i.n,20000).trim())).map(i=>{const o={},t=str(i.t,400).trim(),n=str(i.n,20000);
  if(t)o.t=t;if(n.trim())o.n=n;if(path&&i.h&&!here){o.h=1;here=true}return o});
}
/* Before there could be several, l and w each held one list of items directly. */
export function tidyGroups(w,path){
 if(!Array.isArray(w))return[];if(w.length&&!w.some(p=>Array.isArray(p?.s)))w=[{s:w}];
 return w.filter(p=>p&&Array.isArray(p.s)).map(p=>{const t=str(p.t,100).replace(/\s+/g,' ').trim();return{...(t?{t}:{}),...(isFeeling(p.f)?{f:p.f}:{}),s:tidy(p.s,path)}}).filter(p=>p.t||p.s.length);
}
/* What a square can hold. A loose item is the same thing, waiting for a place. */
function tidyCell(v,horizons){
 const o={};
 if(str(v.t,1))o.t=str(v.t,400);
 if(str(v.n,1))o.n=str(v.n,20000);
 if(HEX.test(v.c))o.c=v.c;
 if(isFeeling(v.s))o.s=v.s;
 if(horizons.some(h=>h.id===v.h))o.h=v.h;
 const l=tidyGroups(v.l),w=tidyGroups(v.w,true);if(l.length)o.l=l;if(w.length)o.w=w;
 return o;
}
export function normalise(r){
 if(!r||typeof r!=='object'||r.v!==1||!r.charts||typeof r.charts!=='object')throw Error('Not a chart backup');
 const s=defaults(),own=id=>typeof id==='string'&&Object.hasOwn(s.charts,id);
 if(Array.isArray(r.horizons))s.horizons=r.horizons.filter(h=>h&&ID.test(h.id)).map(h=>({id:h.id,name:cleanName(str(h.name,60)),color:HEX.test(h.color)?h.color:'#888888'}));
 if(Array.isArray(r.projects)){const seen=new Set();s.projects=r.projects.filter(p=>p&&ID.test(p.id)&&!seen.has(p.id)&&seen.add(p.id)).map(p=>({id:p.id,name:cleanName(str(p.name,60)).replace(/["\\]/g,''),color:HEX.test(p.color)?p.color:'#7a7484'}))}
 const inProject=p=>s.projects.some(x=>x.id===p);
 for(const[id,c]of Object.entries(r.charts)){
  if(!ID.test(id)||!c)continue;
  const cells={};
  for(const[k,v]of Object.entries(c.cells||{})){
   if(!KEY.test(k)||!v)continue;
   const o=tidyCell(v,s.horizons);
   if(Object.keys(o).length)cells[k]=o;
  }
  const p=c.parent;
  s.charts[id]={id,cells,fm:Array.isArray(c.fm)?c.fm.filter(x=>typeof x==='string').slice(0,200):[],parent:p&&KEY.test(p.k)&&p.k!=='g'?{c:p.c,k:p.k}:null,link:['none','goal','block'].includes(c.link)?c.link:'none'};
  if(inProject(c.p))s.charts[id].p=c.p;
 }
 for(const c of Object.values(s.charts)){
  if(c.parent&&!own(c.parent.c))c.parent=null;
  const seen=new Set([c.id]);
  for(let x=c;x.parent&&own(x.parent.c);x=s.charts[x.parent.c]){if(seen.has(x.parent.c)){c.parent=null;break}seen.add(x.parent.c)}
  if(c.parent)delete c.p;if(!c.parent)c.link='none';else if(c.link==='block'&&c.parent.k[0]!=='p')c.link='goal';
 }
 if(Array.isArray(r.inbox))s.inbox=r.inbox.filter(t=>t&&ID.test(t.id)).map(t=>({id:t.id,...tidyCell(t,s.horizons),...(inProject(t.p)?{p:t.p}:{})}));
 const q=r.prefs||{},pick=(o,v,d)=>typeof v==='string'&&Object.hasOwn(o,v)?v:d,d=s.prefs;
 s.prefs={palette:pick(PALETTES,q.palette,d.palette),shape:pick(SHAPES,q.shape,d.shape),size:pick(SIZES,q.size,d.size),look:['System','Light','Dark'].includes(q.look)?q.look:'System',linkDefault:q.linkDefault!==false,readFirst:q.readFirst!==false,
  terms:{g:str(q.terms?.g,30)||'Goal',p:str(q.terms?.p,30)||'Pillar',a:str(q.terms?.a,30)||'Square'}};
 return s;
}

/* ---------- Model ----------
   A linked square is stored once, in the parent. addr() follows links to where it really lives. */
export const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
export function addr(c,k){
 const x=S.charts[c];
 if(x.parent&&x.link!=='none'){
  if(k==='g')return addr(x.parent.c,x.parent.k);
  if(x.link==='block'&&k[0]==='p')return[x.parent.c,'a'+x.parent.k[1]+k[1]];
 }
 return[c,k];
}
export const cell=(c,k)=>{const[a,b]=addr(c,k);return S.charts[a].cells[b]||{}};
export const text=(c,k)=>cell(c,k).t||'';
export function put(c,k,v){const[a,b]=addr(c,k),o={};for(const f in v)if(Array.isArray(v[f])?v[f].length:v[f])o[f]=v[f];
 if(Object.keys(o).length)S.charts[a].cells[b]=o;else delete S.charts[a].cells[b]}
export const nameOf=c=>text(c,'g').trim()||'Untitled chart';
export const all=()=>Object.values(S.charts);
export const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
export const chartsAt=(c,k)=>{const t=addr(c,k);return k==='g'?[]:all().filter(x=>x.parent&&same(addr(x.parent.c,x.parent.k),t))};
export const kids=c=>all().filter(x=>x.parent?.c===c);
export const isAt=(x,c,k)=>x.parent&&x.parent.c===c&&x.parent.k===k;
export const filled=v=>!!(v&&(v.t||v.n||v.l||v.w));
const words=v=>JSON.stringify([v.t,v.n,v.l,v.w]);
export function make(parent,link){const id=uid();S.charts[id]={id,parent,link,cells:{},fm:[]};return S.charts[id]}

/* Change how a chart is tied to its parent. Returns the chart to show, or null if cancelled. */
export async function relink(id,mode){
 const x=S.charts[id];
 if(x.link===mode)return id;
 let show=id;
 if(mode==='block'&&x.parent.k[0]==='a'){
  // An outer square's 3×3 is centred on its pillar, so this chart moves inside that 3×3's chart.
  const{c,k}=x.parent,b=await blockChart(c,+k[1]);
  if(!b)return null;
  x.parent={c:b,k:'p'+k[2]};show=b;
 }
 const keys=['g',...EIGHT.map(i=>'p'+i)];
 const before=Object.fromEntries(keys.map(k=>[k,{...cell(id,k)}]));
 const old=x.link;x.link=mode;
 const linked=keys.filter(k=>!same(addr(id,k),[id,k]));
 const wasLinked=k=>old==='block'||(old==='goal'&&k==='g');
 const clash=linked.filter(k=>!wasLinked(k)&&filled(before[k])&&filled(cell(id,k))&&words(before[k])!==words(cell(id,k)));
 let mine=false;
 if(clash.length){
  const a=await hooks.ask('Which text should stay?',`${clash.length} ${clash.length===1?'square differs':'squares differ'} between this chart and its parent. Linked squares share one text, so one side is replaced. You can undo this.`,[['','Cancel'],['mine','Keep this chart’s'],['parent','Keep the parent’s','main']]);
  if(!a)return null;
  mine=a==='mine';
 }
 for(const k of keys){
  if(linked.includes(k)){
   if(wasLinked(k))continue;
   delete x.cells[k];
   if(filled(before[k])&&(mine||!filled(cell(id,k))))put(id,k,before[k]);
  }else if(wasLinked(k))put(id,k,before[k]);
 }
 return show;
}
/* The chart whose centre 3×3 is block i of chart c. Made if missing. */
export async function blockChart(c,i){
 const k='p'+i,list=chartsAt(c,k),hit=list.find(x=>x.link==='block'&&isAt(x,c,k));
 if(hit)return hit.id;
 if(!list.length)return make({c,k},'block').id;
 return await relink(list[0].id,'block')&&list[0].id;
}
export function swapKeys(o,a,b){const t=o[a];if(o[b])o[a]=o[b];else delete o[a];if(t)o[b]=t;else delete o[b]}
export function moveKids(c,a,b){for(const x of kids(c))if(x.parent.k===a)x.parent.k=b;else if(x.parent.k===b)x.parent.k=a}
export function swapUnder(c,j,m){moveKids(c,'p'+j,'p'+m);for(const q of EIGHT){swapKeys(S.charts[c].cells,'a'+j+q,'a'+m+q);moveKids(c,'a'+j+q,'a'+m+q)}}
export function swapSquares(c,i,j,m){
 swapKeys(S.charts[c].cells,'a'+i+j,'a'+i+m);moveKids(c,'a'+i+j,'a'+i+m);
 for(const b of kids(c))if(b.link==='block'&&b.parent.k==='p'+i)swapUnder(b.id,j,m);
}
export function swapPillars(c,j,m){const x=S.charts[c];
 if(x.link==='block')return swapSquares(x.parent.c,+x.parent.k[1],j,m);
 swapKeys(x.cells,'p'+j,'p'+m);swapUnder(c,j,m)}
export const canSwap=(a,b)=>a!==b&&a[0]===b[0]&&(a[0]==='p'||(a[0]==='a'&&a[1]===b[1]));
export const under=id=>kids(id).flatMap(x=>[x.id,...under(x.id)]);

/* ---------- Moving one square inside another ----------
   ring() is the eight squares around a square, as [chart, keys]. The centre has the pillars, and a pillar has
   its own 3×3. An outer square's are in the chart that shares its 3×3, if there is one. */
function ring(c,k){
 if(k==='g')return[c,EIGHT.map(i=>'p'+i)];
 if(k[0]==='p')return[c,EIGHT.map(i=>'a'+k[1]+i)];
 const b=chartsAt(c,'p'+k[1]).find(x=>x.link==='block');
 return b?[b.id,EIGHT.map(i=>'a'+k[2]+i)]:null;
}
const bare=(c,k)=>!Object.keys(cell(c,k)).length&&!chartsAt(c,k).length;
const around=(c,k)=>{const r=ring(c,k);return r?r[1].filter(q=>!bare(r[0],q)):[]};
export const isFree=(c,k)=>bare(c,k)&&!around(c,k).length;
/* Where something put inside square k would go: {at:[chart,key]}, {make:true} for a new chart, or {full:true}. */
export function roomIn(c,k){
 const spots=[];
 if(k[0]==='a')for(const x of chartsAt(c,k))spots.push([x.id,EIGHT.map(i=>'p'+i)]);
 if(k[0]!=='a'||!spots.length&&around(c,k).length)spots.push(ring(c,k));
 for(const[x,keys]of spots){const q=keys.find(q=>isFree(x,q));if(q)return{at:[x,q]}}
 return spots.length?{full:true}:{make:true};
}
/* Is square b already directly around a, or a around b? Then "inside" has no meaning. */
const touching=(a,b)=>a==='g'?b[0]==='p':a[0]==='p'&&b[0]==='a'&&a[1]===b[1];
export const canEnter=(c,a,b)=>a!=='g'&&a!==b&&!touching(a,b)&&!touching(b,a)&&!!text(c,a)&&!!text(c,b);
/* Move a square with everything beneath it to a free one. Returns false if cancelled, so run it inside attempt(). */
export async function relocate(c,k,[x,to]){
 const own=chartsAt(c,k),shared=own.filter(y=>y.link==='block'),from=ring(c,k);
 const under=from?from[1].map(q=>[{...cell(from[0],q)},kids(from[0]).filter(y=>y.parent.k===q)]):[];
 const deep=shared.length||under.some(([v,ks])=>Object.keys(v).length||ks.length);
 let home=[x,to]; // where the squares around it, and any chart sharing them, will hang from
 if(deep&&to[0]==='a'){const b=await blockChart(x,+to[1]);if(!b)return false;home=[b,'p'+to[2]]}
 const v={...cell(c,k)};
 put(c,k,{});if(from)for(const q of from[1])put(from[0],q,{});
 put(x,to,v);
 for(const y of own)y.parent=y.link==='block'?{c:home[0],k:home[1]}:{c:x,k:to};
 if(deep)under.forEach(([w,ks],i)=>{const q='a'+home[1][1]+i;put(home[0],q,w);for(const y of ks)y.parent={c:home[0],k:q}});
 return true;
}
/* A square has one inside: its own chart and the 3×3 around it, one level in, are the same eight squares.
   A new chart joins that 3×3 straight away if its parent's chart exists; otherwise joinRings() does it later. */
export function makeOwn(c,k){const r=k[0]==='a'&&ring(c,k);return r?make({c:r[0],k:'p'+k[2]},'block'):make({c,k},'goal')}
/* Join up charts that were made apart from a 3×3 nobody has written in. Returns whether anything changed. */
export function joinRings(){
 let did=false;
 for(const x of all()){
  if(x.link!=='goal'||x.parent?.k[0]!=='a')continue;
  const{c,k}=x.parent,r=ring(c,k);if(!r||around(c,k).length||chartsAt(c,k).some(y=>y.link==='block'))continue;
  const mine=EIGHT.map(i=>x.cells['p'+i]);
  EIGHT.forEach(i=>delete x.cells['p'+i]);x.parent={c:r[0],k:'p'+k[2]};x.link='block';
  mine.forEach((v,i)=>v&&put(x.id,'p'+i,v));did=true;
 }
 return did;
}
/* Returns where it ended up, or null. */
export async function putInside(c,a,b){
 const r=roomIn(c,b);if(!canEnter(c,a,b)||r.full)return null;
 const at=r.at||[makeOwn(c,b).id,'p0'];
 return await relocate(c,a,at)?at:null;
}

/* ---------- Feelings beneath a square ----------
   Returns a lookup: (chart, key) -> Map of everything felt inside that square, however many charts down.
   It indexes the charts once and remembers each answer, so make a new one after any change. */
export function feelingsWithin(){
 const at=new Map(),memo=new Map(),id=(c,k)=>addr(c,k).join();
 for(const x of all())if(x.parent){const q=id(x.parent.c,x.parent.k);at.set(q,[...at.get(q)||[],x])}
 const own=(c,k,out)=>{const v=cell(c,k),[a,b]=addr(c,k),q=a+','+b;
  if(v.s)out.set(q,{n:v.s,c:a,k:b,t:v.t});
  (v.w||[]).forEach((p,i)=>p.f&&out.set(q+','+i,{n:p.f,c:a,k:b,t:p.t||'Path '+(i+1),i,of:v.t}))};
 const inside=(c,k)=>{
  const q=id(c,k);if(memo.has(q))return memo.get(q);
  const out=new Map(),[a,b]=addr(c,k),charts=at.get(q)||[],next=[];memo.set(q,out);
  if(b[0]==='p')next.push(...EIGHT.map(i=>[a,'a'+b[1]+i]));
  if(b[0]==='a')for(const x of at.get(id(a,'p'+b[1]))||[])if(x.link==='block')next.push(...EIGHT.map(i=>[x.id,'a'+b[2]+i]));
  for(const x of charts){if(x.link==='none')own(x.id,'g',out);next.push(...EIGHT.map(i=>[x.id,'p'+i]))}
  for(const[y,j]of next){own(y,j,out);for(const[w,f]of inside(y,j))out.set(w,f)}
  return out};
 return inside;
}
