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
/* Lists (l) and paths (w) are both arrays of {t:name, s:items}, and an item can hold what a square can: text t, notes n,
   feeling s, colour c, links u, horizon z (h is taken), and lists and paths of its own, to any depth. x is the id of a chart it opens into. In a path, h:1 marks where the person is now.
   Blank rows are dropped. */
export function tidy(list,path){
 if(!Array.isArray(list))return[];let here=false;
 return list.filter(i=>i&&typeof i==='object').map(i=>{const o={},t=str(i.t,400).trim(),n=str(i.n,20000),l=tidyGroups(i.l),w=tidyGroups(i.w,true);
  if(t)o.t=t;if(n.trim())o.n=n;if(l.length)o.l=l;if(w.length)o.w=w;if(typeof i.x==='string'&&ID.test(i.x))o.x=i.x;
  const u=tidyLinks(i.u);if(u.length)o.u=u;if(!filled(o))return null;
  if(isFeeling(i.s))o.s=i.s;if(HEX.test(i.c))o.c=i.c.toLowerCase();if(typeof i.z==='string'&&ID.test(i.z))o.z=i.z;if(str(i.hz,80))o.hz=str(i.hz,80);
  if(path&&i.h&&!here){o.h=1;here=true}return o}).filter(Boolean);
}
/* Web addresses only, so that a link can never run anything. */
export const LINK=/^https?:\/\/[^\s<>"]+$/i;
export const tidyLinks=u=>Array.isArray(u)?[...new Set(u.filter(x=>typeof x==='string'&&x.length<=2000&&LINK.test(x)))].slice(0,50):[];
/* A list or path that others show has an id. One that shows others names them by theirs in r. It can also always show some,
   by the rules in a: '*l' every list inside the same place, '*w' every path, '=name' every one with that name. e are ids it
   leaves out all the same, and d those whose items' own lists come along. All are kept, even when empty. */
export const isLinked=p=>!!(p&&(p.r||p.a));
export const holds=p=>!!(p.t||p.s.length||p.id||isLinked(p));
export const ruleFor=name=>'='+cleanName(name).replace(/\\/g,'').replace(/\s+/g,' ').trim().toLowerCase();
export function tidyShows(p){
 const ids=x=>Array.isArray(x)?[...new Set(x.filter(i=>typeof i==='string'&&ID.test(i)))].slice(0,200):[],o={},r=ids(p.r),e=ids(p.e),d=ids(p.d);
 const a=Array.isArray(p.a)?[...new Set(p.a.filter(x=>typeof x==='string').map(x=>x==='*l'||x==='*w'?x:x[0]==='='?ruleFor(x.slice(1,101)):'').filter(x=>x.length>1))].sort().slice(0,50):[];
 if(r.length)o.r=r;if(a.length)o.a=a;if((r.length||a.length)&&e.length)o.e=e;if((r.length||a.length)&&d.length)o.d=d;return o;
}
/* Before there could be several, l and w each held one list of items directly. */
export function tidyGroups(w,path){
 if(!Array.isArray(w))return[];if(w.length&&!w.some(p=>Array.isArray(p?.s)))w=[{s:w}];
 return w.filter(p=>p&&Array.isArray(p.s)).map(p=>{const t=str(p.t,100).replace(/\s+/g,' ').trim();const b=tidyShows(p);
  return{...(t?{t}:{}),...(isFeeling(p.f)?{f:p.f}:{}),...(typeof p.id==='string'&&ID.test(p.id)?{id:p.id}:{}),...b,s:tidy(p.s,path)}}).filter(holds);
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
 const u=tidyLinks(v.u);if(u.length)o.u=u;
 eachItem(o,i=>{delete i.hz;if(i.z&&!horizons.some(h=>h.id===i.z))delete i.z});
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
export const filled=v=>!!(v&&(v.t||v.n||v.l||v.w||v.u||v.x));
const words=v=>JSON.stringify([v.t,v.n,v.l,v.w,v.u]);

/* ---------- Items within items ----------
   A place is where something lives: a square {c,k} or a loose item {loose}, then a path of [l or w, which one, which item]. */
export function eachItem(v,fn,path=[]){for(const f of['l','w'])(v[f]||[]).forEach((p,i)=>p.s.forEach((x,n)=>{const at=[...path,[f,i,n]];fn(x,at);eachItem(x,fn,at)}))}
export const eachPlace=fn=>{for(const c of Object.keys(S.charts).sort())for(const k of Object.keys(S.charts[c].cells).sort())if(same(addr(c,k),[c,k]))fn(S.charts[c].cells[k],{c,k});
 for(const v of[...S.inbox].sort((a,b)=>a.id<b.id?-1:1))fn(v,{loose:v.id})};
/* Charts that items open into: Map of chart id -> the item's place. If two items name one chart, the first holds it.
   A chart that ends up inside itself is let go, so everything stays reachable. */
export function holders(){
 const m=new Map();
 eachPlace((v,at)=>eachItem(v,(i,path)=>{const x=S.charts[i.x];if(x&&!x.parent&&!m.has(i.x))m.set(i.x,{...at,path})}));
 for(const id of[...m.keys()]){const seen=new Set();for(let c=id;c&&!seen.has(c);c=S.charts[c].parent?.c||m.get(c)?.c){seen.add(c);const up=S.charts[c].parent?.c||m.get(c)?.c;if(up===id){m.delete(id);break}}}
 return m;
}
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
export const under=(id,H=holders())=>[...kids(id).map(x=>x.id),...[...H].filter(([,h])=>h.c===id).map(([x])=>x)].flatMap(x=>[x,...under(x,H)]);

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

/* Every list and path in something, at any depth. */
export const eachGroup=(v,fn)=>{const go=x=>{for(const f of['l','w'])x[f]?.forEach(fn)};go(v);eachItem(v,go)};
/* ---------- Lists that show other lists ----------
   A linked list shows the items of others, wherever those are now. The items stay where they are stored.
   listPlaces() finds every list and path once, for as long as nothing changes. */
export function listPlaces(){
 const P={all:[],byId:new Map(),of:new Map(),H:holders()},look=(v,at)=>{for(const f of['l','w'])(v[f]||[]).forEach((g,i)=>{
  const x={to:{...at,f,i},g};P.all.push(x);P.of.set(g,x);if(g.id&&!P.byId.has(g.id))P.byId.set(g.id,x)})};
 eachPlace((v,at)=>{look(v,at);eachItem(v,(x,path)=>look(x,{...at,path}))});return P;
}
/* Where something is, stepping outwards one place at a time. */
function* outwards(p,H=holders()){
 for(const seen=new Set();p;){
  yield p;
  if(p.path?.length){p={...p,path:p.path.slice(0,-1)};continue}
  if(p.loose)return;
  const[c,k]=addr(p.c,p.k),at=c+' '+k;if(seen.has(at))return;seen.add(at);
  const x=S.charts[c];p=k==='g'?x.parent?{...x.parent}:H.get(c):{c,k:k[0]==='a'?'p'+k[1]:'g'};
 }
}
const spot=p=>JSON.stringify([p.loose||addr(p.c,p.k),p.path||[]]),groupSpot=p=>spot(p)+p.f+p.i;
export const samePlace=(p,q)=>spot(p)===spot(q);
/* Everything a list is somewhere inside of: places, and lists whose items lead to it. */
const around1=(x,H)=>{if(!x.in){x.in=new Set();for(const q of outwards(x.to,H)){x.in.add(spot(q));if(q.path?.length){const[f,i]=q.path.at(-1);x.in.add(groupSpot({...q,path:q.path.slice(0,-1),f,i}))}}}return x.in};
/* Is place p at or anywhere beneath top? */
export function beneath(p,top,H){const t=spot(top);for(const q of outwards(p,H))if(spot(q)===t)return true;return false}
/* Sorts places the way the chart reads: area by area, and what is inside a square straight after it. */
const readingOrder=(p,H)=>(p.loose?'~'+p.loose:'')+[...outwards(p,H)].reverse().map(q=>q.path?.length?q.path.at(-1).map(x=>String(x).padStart(4,'0')).join('.'):q.k?addr(q.c,q.k)[1]:'').join('/')+'#'+p.f+String(p.i).padStart(4,'0');
export const orderOf=(x,P)=>x.at??=readingOrder(x.to,P.H);
/* Is list x beneath a place, or (with f and i) inside the items of the list there? */
export const isInside=(x,to,P)=>around1(x,P.H).has(to.f?groupSpot(to):spot(to));
export const fits=(x,rule)=>rule[0]==='*'?x.to.f===rule[1]:!!x.g.t&&ruleFor(x.g.t)===rule;
/* The ones a list shows itself: [{to, g, id, auto, deep}], and {id, to:null} for one that is gone. */
function direct(me,P){
 const{g}=me,out=new Map(),gone=[],skip=new Set(g.e||[]),{f,i,...here}=me.to,add=(x,o)=>{if(x.g!==g&&!out.has(x.g))out.set(x.g,{to:x.to,g:x.g,id:x.g.id,x,...o})};
 for(const id of g.r||[]){const x=P.byId.get(id);if(x)add(x,{});else gone.push({id,to:null})}
 if(g.a)for(const x of P.all)if((holds(x.g))&&!skip.has(x.g.id)&&g.a.some(r=>fits(x,r))&&isInside(x,here,P))add(x,{auto:true});
 if(g.d)for(const y of[...out.values()])if(g.d.includes(y.id))for(const x of P.all)if(!skip.has(x.g.id)&&isInside(x,y.to,P))add(x,{deep:true});
 return[...[...out.values()].sort((a,b)=>orderOf(a.x,P)<orderOf(b.x,P)?-1:1),...gone];
}
/* Everything a list shows from elsewhere. One that is itself linked brings along what it shows (via is the entry it came
   through). Nothing is shown twice, and circles end. */
export function shownIn(g,P=listPlaces()){
 const me=P.of.get(g);if(!isLinked(g)||!me)return[];if(me.shows)return me.shows;
 const out=direct(me,P),seen=new Set([g,...out.map(x=>x.g)]);
 for(const y of out)if(y.g&&isLinked(y.g))for(const x of direct(y.x,P))if(x.g&&!seen.has(x.g)&&!g.e?.includes(x.id)){seen.add(x.g);out.push({...x,via:y})}
 return me.shows=out;
}
export const sizeOf=(g,P)=>g.s.length+(isLinked(g)?shownIn(g,P).reduce((n,x)=>n+(x.g?.s.length||0),0):0);
/* Give the lists at these places an id. */
export const nameLists=to=>to.map(p=>{const v=getAt(p),g=v[p.f][p.i];if(g.id)return g.id;const id=uid();setAt(p,{...v,[p.f]:v[p.f].map((x,n)=>n===p.i?{...x,id}:x)});return id});
/* Choose what list i at a place shows. All but the rules in always are places with f and i. */
export function linkLists(at,i,to,{always=[],deep=[],except=[]}={}){
 const f=at.f||'l',n={r:nameLists(to),a:always,d:nameLists(deep),e:nameLists(except)},v=getAt(at);
 setAt(at,{...v,[f]:v[f].map((g,j)=>{if(j!==i)return g;const{r,a,d,e,...x}=g;return{...x,...tidyShows(n)}})});dropIds();
}
/* An id is only needed while some list names that one. */
export function dropIds(){
 const used=new Set(),each=fn=>eachPlace(v=>eachGroup(v,fn));
 each(g=>{for(const f of['r','d','e'])g[f]?.forEach(x=>used.add(x))});each(g=>{if(g.id&&!used.has(g.id))delete g.id});
}

/* ---------- Turning one kind of thing into another ----------
   Everything keeps its contents. All of these change S at once, and the caller makes the undo step. */
const keep=v=>Object.fromEntries(Object.entries(v).filter(([,x])=>Array.isArray(x)?x.length:x));
export const toItem=({h,id,p,...v})=>keep({...v,z:h});
export const toCell=({h,z,x,...i})=>keep({...i,h:z});
export const getAt=p=>(p.path||[]).reduce((v,[f,i,n])=>v?.[f]?.[i]?.s[n],p.loose?S.inbox.find(x=>x.id===p.loose):cell(p.c,p.k));
/* Pass null to take an item or a loose thing away. */
export function setAt(p,nv){
 nv&&=keep(nv);
 const at=(v,[[f,i,n]=[],...rest])=>f===undefined?nv:keep({...v,[f]:v[f].map((g,a)=>a!==i?g:{...g,s:g.s.flatMap((x,b)=>{if(b!==n)return[x];const y=at(x,rest);return y?[y]:[]})}).filter(g=>nv||holds(g)||g.f||g.$)}); // the last one out takes an unnamed list with it
 const v=at(getAt({...p,path:[]}),p.path||[]);
 if(!p.loose)put(p.c,p.k,v||{});else S.inbox=v?S.inbox.map(x=>x.id===p.loose?{...keep(v),id:x.id}:x):S.inbox.filter(x=>x.id!==p.loose);
}
/* Take a square with everything around and beneath it, as one item. The squares around it become its first list.
   A chart that shares squares with it is part of that; any other chart of its own stays a chart. */
export function lift(c,k){
 const own=chartsAt(c,k),r=ring(c,k),v=toItem(cell(c,k)),inner=r?r[1].map(q=>lift(r[0],q)).filter(filled):[];
 for(const x of own)if(x.link==='block')delete S.charts[x.id];
 else{const g=x.link==='goal'?keep({t:v.t}):x.cells.g;x.parent=null;x.link='none';if(g&&Object.keys(g).length)x.cells.g=g;
  if(v.x)inner.push(keep({t:x.cells.g?.t,x:x.id}));else v.x=x.id}
 put(c,k,{});
 return keep({...v,l:[...(inner.length?[{s:inner}]:[]),...v.l||[]]});
}
export function takeAway(at){
 if(!at.loose&&!at.path?.length)return lift(at.c,at.k);
 const v=getAt(at);setAt(at,null);
 return at.path?.length?(({h,...i})=>i)(v):toItem(v);
}
const start=s=>s.length&&!s.some(i=>i.h)?[{...s[0],h:1},...s.slice(1)]:s; // a path begins somewhere
const join=(a,b)=>[a,b].filter(Boolean).join('\n\n');
export const blend=(v,w)=>keep({...v,...keep(w),n:w.n&&v.n&&w.n.includes(v.n)?w.n:join(w.n,v.n),l:[...w.l||[],...v.l||[]],w:[...w.w||[],...v.w||[]],u:tidyLinks([...w.u||[],...v.u||[]])});
/* The 3×3 around a pillar, or a whole chart, becomes a list or path (f) of whatever it belongs to: a square, an item, or
   a new loose item when it stood alone. Returns that place, with f and which one it is. */
export function foldArea(c,k,f){
 const s=EIGHT.map(j=>lift(c,'a'+k[1]+j)).filter(filled);
 for(const x of chartsAt(c,k))if(x.link==='block')delete S.charts[x.id];
 const v=cell(c,k),all=[...v[f]||[],{s:f==='w'?start(s):s}];put(c,k,{...v,[f]:all});
 return{c,k,f,i:all.length-1};
}
/* Is there anything in the squares inside this one? */
export const hasInside=(c,k)=>k!=='g'&&(around(c,k).length>0||chartsAt(c,k).length>0);
/* The same for whatever is inside a square, wherever those squares live. */
export function foldInside(c,k,f){
 if(k[0]==='p'&&around(c,k).length)return foldArea(c,k,f);
 const own=chartsAt(c,k)[0];if(own)return foldChart(own.id,f);
 const r=ring(c,k),s=r[1].map(q=>lift(r[0],q)).filter(filled),v=cell(c,k),all=[...v[f]||[],{s:f==='w'?start(s):s}];
 put(c,k,{...v,[f]:all});return{c,k,f,i:all.length-1};
}
export function foldChart(id,f){
 const x=S.charts[id];if(x.link==='block')return foldArea(x.parent.c,x.parent.k,f);
 const at=x.parent||holders().get(id),g=x.link==='none'?x.cells.g||{}:{};
 let s=EIGHT.map(i=>lift(id,'p'+i)).filter(filled);if(f==='w')s=start(s);
 delete S.charts[id];
 if(!at){const loose=uid();S.inbox.unshift(keep({...g,id:loose,p:x.p,[f]:[...(s.length?[{s}]:[]),...g[f]||[]]}));return{loose,f,i:0}}
 const place=at.path?at:{c:at.c,k:at.k},v=getAt(place),{t,...rest}=at.path?toItem(g):g,b=blend(rest,v),named=t&&t.trim()!==(v.t||'').trim()?{t:t.slice(0,100)}:{};
 if(b.x===id)delete b.x;
 b[f]=[...b[f]||[],...(s.length||named.t?[{...named,s}]:[])];setAt(place,b);
 return{...place,f,i:Math.max(0,b[f].length-1)};
}
/* The eight squares a list would turn into, as [chart, keys], or null when a new chart is needed. */
function slots(at){
 if(at.path?.length){const x=getAt(at).x;return Object.hasOwn(S.charts,x||'')?[x,EIGHT.map(i=>'p'+i)]:null}
 if(at.loose)return null;
 const own=at.k[0]==='a'&&chartsAt(at.c,at.k)[0];
 return own?[own.id,EIGHT.map(i=>'p'+i)]:ring(at.c,at.k);
}
/* How many items there are, and how many squares are free for them. */
export function canUnfold(at,f,i){const s=slots(at),n=getAt(at)[f][i].s.length,free=s?s[1].filter(k=>isFree(s[0],k)).length:8;return{n,free,ok:n>0&&n<=free&&!isLinked(getAt(at)[f][i])}}
export const above=c=>{const r=new Set(),H=holders();for(;c&&!r.has(c);c=S.charts[c]?.parent?.c||H.get(c)?.c)r.add(c);return r};
/* Put an item in a square. With deep, its unnamed list of up to eight goes back into the squares around it. */
export function plant(i,c,k,deep){
 const own=EIGHT.map(n=>'a'+k[1]+n),l=i.l||[],j=deep&&k[0]==='p'?l.findIndex(g=>!g.t&&!g.id&&!isLinked(g)&&g.s.length<9):-1,x=Object.hasOwn(S.charts,i.x||'')&&S.charts[i.x];
 put(c,k,blend(toCell({...i,l:l.filter((_,n)=>n!==j)}),cell(c,k)));
 if(x&&!x.parent&&!above(c).has(x.id)){
  const g=x.cells.g||{},sameText=(g.t||'')===(i.t||'')&&Object.keys(g).every(q=>q==='t');
  x.parent={c,k};x.link=sameText?'goal':'none';if(sameText)delete x.cells.g;delete x.p;
  // A square has one inside, so a chart on a pillar shares the 3×3 around it when that is empty.
  if(sameText&&j<0&&k[0]==='p'&&own.every(q=>isFree(c,q))){const p=EIGHT.map(n=>x.cells['p'+n]);EIGHT.forEach(n=>delete x.cells['p'+n]);x.link='block';p.forEach((v,n)=>v&&put(x.id,'p'+n,v))}}
 if(j>=0)l[j].s.forEach((s,n)=>plant(s,c,'a'+k[1]+n));
}
/* A list or path becomes the squares inside whatever it belongs to. Returns the chart and a square to show. */
export function unfold(at,f,i){
 const v=getAt(at),g=v[f][i],named=g.t&&!/^(List|Path) \d+$/.test(g.t)&&g.t!==v.t;
 const rest={...v,[f]:v[f].filter((_,j)=>j!==i)};
 if(named&&(v.t||!at.loose||at.path?.length))rest.n=join(v.n,`From the ${f==='l'?'list':'path'} “${g.t}”.`);
 let s=slots(at);
 if(at.loose&&!at.path?.length){const x=make(null,'none'),{id,p,...c}=rest;x.cells.g=keep({...c,t:v.t||g.t||''});if(p)x.p=p;S.inbox=S.inbox.filter(y=>y.id!==at.loose);s=[x.id,EIGHT.map(j=>'p'+j)]}
 else{
  if(!s&&at.path?.length){const x=make(null,'none');x.cells.g=keep({t:v.t});rest.x=x.id;s=[x.id,EIGHT.map(j=>'p'+j)]}
  setAt(at,rest);
  if(!s)s=[makeOwn(at.c,at.k).id,EIGHT.map(j=>'p'+j)]}
 const free=s[1].filter(k=>isFree(s[0],k));
 g.s.forEach((x,n)=>plant(x,s[0],free[n],true));
 return[s[0],free[0]];
}
/* A list becomes a path, or the other way round. Returns which one it now is. */
export function turnGroup(at,f,i){
 const v=getAt(at),o=f==='l'?'w':'l',g=v[f][i];
 setAt(at,{...v,[f]:v[f].filter((_,j)=>j!==i),[o]:[...v[o]||[],{...g,s:o==='w'?start(g.s):g.s.map(({h,...x})=>x)}]});
 return(v[o]||[]).length;
}
/* Move anything to the end of a list or path: to is a place with f and i. Returns where it went, or null if that is inside itself. */
export function intoGroup(from,to){
 const snap=JSON.stringify(S);getAt(to)[to.f][to.i].$=1;const it=takeAway(from);let hit=null;
 const look=(v,at)=>['l','w'].forEach(f=>(v[f]||[]).forEach((g,i)=>{if(g.$){delete g.$;hit={...at,f,i,row:g.s.push(it)-1}}}));
 eachPlace((v,at)=>{look(v,at);eachItem(v,(x,path)=>look(x,{...at,path}))});
 if(!hit){setS(JSON.parse(snap));return null}
 return hit;
}
/* Move something to row n of a list or path, or to its end. Within one list this only changes the order. */
export function moveInto(from,to,n){
 const last=from.path?.at(-1),up=last&&{...from,path:from.path.slice(0,-1),f:last[0],i:last[1]},arrange=(p,a,b)=>{const v=getAt(p),s=[...v[p.f][p.i].s];s.splice(b,0,...s.splice(a,1));setAt(p,{...v,[p.f]:v[p.f].map((g,j)=>j===p.i?{...g,s}:g)});return{...p,row:b}};
 if(up&&groupSpot(up)===groupSpot(to)){const len=getAt(up)[up.f][up.i].s.length;return arrange(up,last[2],n===undefined?len-1:n>last[2]?n-1:n)}
 const hit=intoGroup(from,to);if(!hit||n===undefined)return hit;
 const{row,...p}=hit;return arrange(p,row,Math.min(n,row));
}
/* Two items trade places, wherever they are. In a path, "I'm here" stays with the stage when both are in that path. */
export function swapItems(p,q){
 if(isWithin(p,q)||isWithin(q,p))return null;
 const a=getAt(p),b=getAt(q),one=samePlace({...p,path:p.path.slice(0,-1)},{...q,path:q.path.slice(0,-1)})&&p.path.at(-1).slice(0,2).join()===q.path.at(-1).slice(0,2).join(),put1=(x,h)=>{const{h:_,...y}=x;return h?{...y,h:1}:y};
 setAt(p,one?b:put1(b,a.h));setAt(q,one?a:put1(a,b.h));return true;
}
/* Is p the same as q, or somewhere in q's own items? */
export const isWithin=(p,q)=>spot({...p,path:[]})===spot({...q,path:[]})&&(q.path||[]).every((s,n)=>s.join()===p.path?.[n]?.join());
export function addTo(to,texts){
 const v=getAt(to),l=texts.map(t=>t.trim().slice(0,400)).filter(Boolean).map(t=>({t}));if(!l.length)return false;
 if(to.f==='w'&&!v.w[to.i].s.length)l[0].h=1; // a new path starts where you are
 setAt(to,{...v,[to.f]:v[to.f].map((g,j)=>j===to.i?{...g,s:[...g.s,...l]}:g)});return true;
}
/* Put something inside an item or a loose thing: at the end of its first list or path (f), made if it has none. */
export function nestIn(from,to,f){
 const v=getAt(to),was=getAt(from);if(!v||!was)return null;
 let i=(v[f]||[]).findIndex(g=>!g.t);if(i<0)i=0;
 if(!v[f]?.length)setAt(to,{...v,[f]:[{s:[]}]});
 const hit=intoGroup(from,{...to,f,i});if(!hit||f!=='w')return hit;
 const{f:_,i:__,row,...at}=hit,x=getAt(at),s=x.w[i].s;
 setAt(at,{...x,...(was.h&&at.path?.length?{h:1}:{}),w:x.w.map((g,n)=>n===i&&(was.h||s.length===1)?{...g,s:g.s.map(({h,...y},b)=>b===row?{...y,h:1}:y)}:g)});
 return hit;
}
/* Put one of a thing's lists inside another of them, as an item (name is for one without), or inside item m of it.
   Returns which one the other list now is. */
export function nestGroup(at,f,i,j,m,name){
 const v=getAt(at),g=v[f][i],it=keep({t:g.t||name,s:g.f,[f]:holds({...g,t:''})?[{s:g.s,...(g.id?{id:g.id}:{}),...tidyShows(g)}]:[]});
 setAt(at,{...v,[f]:v[f].map((o,a)=>a!==j?o:{...o,s:m===undefined?[...o.s,it]:o.s.map((x,b)=>b===m?{...x,[f]:[...x[f]||[],g]}:x)}).filter((_,a)=>a!==i)});
 return j>i?j-1:j;
}
/* Put a chart that stands alone in a free area of another. Returns [chart, key], or null if there is none or it is inside itself. */
export function nestChart(id,c){
 const x=S.charts[id],k=EIGHT.map(i=>'p'+i).find(q=>isFree(c,q));
 if(!k||x.parent||above(c).has(id))return null;
 const it={...toItem(x.cells.g||{}),x:id};it.t||='Untitled chart';x.cells.g={t:it.t};plant(it,c,k);return[c,k];
}
export function toLoose(from){
 const{x,...i}=takeAway(from),id=uid(),v=toCell(i);
 if(x)v.l=[{s:[keep({t:i.t||nameOf(x),x})]},...v.l||[]]; // its chart stays one step away
 S.inbox.unshift({id,...v});return id;
}

/* ---------- Feelings beneath a square ----------
   Returns a lookup: (chart, key) -> Map of everything felt inside that square, however many charts down.
   It indexes the charts once and remembers each answer, so make a new one after any change.
   Each is {n:feeling, t:text} with its place, and for a path also i (which one) and of (what it belongs to). */
const placeId=p=>(p.loose||addr(p.c,p.k).join())+(p.path||[]).map(s=>'/'+s.join('.')).join('');
export function ownFeelings(v,at,out){const q=placeId(at);
 if(v.s)out.set(q,{n:v.s,...at,t:v.t});
 (v.w||[]).forEach((p,i)=>p.f&&out.set(q+','+i,{n:p.f,...at,t:p.t||'Path '+(i+1),i,of:v.t}))}
export function feelingsWithin(){
 const at=new Map(),memo=new Map(),id=(c,k)=>addr(c,k).join();
 for(const x of all())if(x.parent){const q=id(x.parent.c,x.parent.k);at.set(q,[...at.get(q)||[],x])}
 const own=(c,k,out)=>{const[a,b]=addr(c,k);ownFeelings(cell(c,k),{c:a,k:b},out)};
 const add=(c,k,out)=>{own(c,k,out);for(const[q,f]of inside(c,k))out.set(q,f)};
 const beneath=(v,at,out)=>{
  const open=x=>{if(Object.hasOwn(S.charts,x||''))for(const k of['g',...EIGHT.map(i=>'p'+i)])add(x,k,out)};open(v.x);
  eachItem(v,(i,path)=>{ownFeelings(i,{...at,path:[...at.path||[],...path]},out);open(i.x)});return out};
 const inside=(c,k)=>{
  const q=id(c,k);if(memo.has(q))return memo.get(q);
  const out=new Map(),[a,b]=addr(c,k),charts=at.get(q)||[],next=[];memo.set(q,out);beneath(cell(c,k),{c:a,k:b},out);
  if(b[0]==='p')next.push(...EIGHT.map(i=>[a,'a'+b[1]+i]));
  if(b[0]==='a')for(const x of at.get(id(a,'p'+b[1]))||[])if(x.link==='block')next.push(...EIGHT.map(i=>[x.id,'a'+b[2]+i]));
  for(const x of charts){if(x.link==='none')add(x.id,'g',out);next.push(...EIGHT.map(i=>[x.id,'p'+i]))}
  for(const[y,j]of next)add(y,j,out)
  return out};
 inside.item=(v,at)=>beneath(v,at,new Map());
 return inside;
}
