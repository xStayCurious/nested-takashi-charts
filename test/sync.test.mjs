import test from 'node:test';
import assert from 'node:assert/strict';
import {S,setS,example,defaults,normalise,make,put,cell,relink,EIGHT,putInside,roomIn,canEnter,relocate,isFree,chartsAt,keyAt,makeOwn,joinRings,blockChart,tidyGroups,feelingsWithin,eachItem,eachPlace,holders,under,getAt,setAt,nameOf,foldChart,unfold,canUnfold,turnGroup,intoGroup,takeAway,plant,toLoose,nestIn,nestGroup,nestChart,linkLists,listPlaces,shownIn,sizeOf,beneath,eachGroup,moveInto,swapItems,addTo} from '../public/model.js';
import {toFiles,parseFile} from '../public/markdown.js';
import {runSync,reconcile} from '../public/sync.js';

const clone=x=>JSON.parse(JSON.stringify(x));
/* A pretend folder. byName: file names are identities, as on disk; otherwise ids, as in Drive. */
const remote=(byName=false)=>{let n=0;const fs=new Map();return{fs,mergeCopies:!byName,norm:byName?x=>x.toLowerCase():undefined,
 async list(){return{root:'r',files:[...fs].map(([rid,f])=>({rid,name:f.name,rev:f.rev}))}},
 async read(rid){return fs.get(rid).text},
 async write(rid,name,text){if(this.fail&&this.fail--===1)throw Error('cut off');if(byName)for(const k of fs.keys())if(k!==name&&k.toLowerCase()===name.toLowerCase())fs.delete(k);const id=byName?name:rid||'id'+ ++n;fs.set(id,{name,text,rev:'v'+ ++n});return{rid:id,rev:'v'+n}},
 async remove(rid){fs.delete(rid)}}};
const device=s=>({s:clone(s),rec:{files:{}}});
const on=(d,f)=>{setS(d.s);const r=f();d.s=S;return r};
const sync=async(io,d)=>{setS(d.s);await runSync(io,d.rec,{onPull(){},save(){}});d.s=S};
const texts=s=>{setS(s);return Object.fromEntries([...toFiles()].map(([k,v])=>[k,v.text]))};
const load=files=>{setS({...defaults(),charts:{},inbox:[]});reconcile(files.map((f,i)=>({rid:i+'',rev:'',...f})));return S};
const strip=s=>{const c=clone(s);c.inbox=c.inbox.map(t=>t.t);return c};

test('example survives a trip through Markdown',()=>{
 setS(example());const f=[...toFiles().values()];
 assert.deepEqual(strip(load(f)),strip(example()));
});
test('awkward text survives',()=>{
 const nasty=['(empty)','a {b}','{This year}','a -> [[X]]','back\\slash \\{','line one\nline two','<br>','# head','- item','> q','[ ] todo','{#aabbcc}','{stage: just an idea}','{feeling: reaching}','x\\','---'];
 setS({...defaults(),charts:{}});const c=make(null,'none');
 nasty.forEach((t,i)=>put(c.id,'a'+(i>>3)+(i&7),{t,n:nasty.slice(i).join('\n')+'\n\n  end',c:i%2?'#aabbcc':'',s:i%4,h:i%3?'h2':'',l:i%3?nasty.slice(i).map((t,j)=>({t,...(j%2?{n:nasty.join('\n')}:{})})):[],w:i%2?[{s:nasty.map((t,j)=>({t,...(j===i?{h:1}:{})}))}]:[]}));
 for(const k of['g','p0','p5'])put(c.id,k,{t:'x',l:[{t:'+ List'},{n:'only a note'}],w:[{s:[{t:'{here}'},{t:'1. a',h:1}]},...nasty.map(t=>({t:t.replace(/\n/g,' '),s:[{t:'x'}]})),{t:'Named only',f:3,s:[]},{f:1,s:[{t:'no name'}]}]});
 put(c.id,'p6',{c:'#112233'});
 const s=clone(normalise(S));assert.deepEqual(load([...toFiles().values()]).charts,s.charts);
});
test('hand-written files are understood and nothing is dropped',()=>{
 const s=load([{name:'My goal.md',text:'---\nharada: chart\ntags:\n  - life\n---\nintro\n# My goal\n## One\n- a {Soon}\n  - nested\nloose\n'+EIGHT.map(i=>'- x'+i).join('\n')},{name:'Sub.md',text:'---\r\nharada: chart\r\nparent: "[[My goal]]"\r\nsquare: p0\r\nlink: 3x3\r\n---\r\n# One\r\n## a\r\n- deep'},{name:'Diary.md',text:'dear diary'}]);
 const [a,b]=Object.values(s.charts);
 assert.equal(a.cells.g.n,'intro');assert.deepEqual(a.fm,['tags:','  - life']);
 assert.equal(a.cells.a00.n,'- nested\nloose');assert.equal(a.cells.p0.n,'- x7');
 assert.equal(s.horizons.at(-1).name,'Soon');assert.equal(b.parent.c,a.id);assert.equal(b.link,'block');assert.equal(cell(b.id,'p0').t,'a');
});
for(const disk of[false,true])test((disk?'folder':'Drive')+': edits, conflicts, renames and deletes across two devices',async()=>{
 const io=remote(disk),A=device(example()),B=device(example());
 await sync(io,A);assert.equal(io.fs.size,5);
 on(A,()=>{put('life','p1',{t:'Work'});delete S.charts.japan});await sync(io,A);
 await sync(io,B); // B only had the untouched example, so it must not bring Japan back
 assert.equal(B.s.charts.japan,undefined);assert.equal(B.s.charts.life.cells.p1.t,'Work');
 on(A,()=>put('life','a00',{t:'From A'}));on(B,()=>{put('life','a01',{t:'From B'});put('life','a02',{t:'B2'})});
 on(A,()=>put('life','a02',{t:'A2'}));
 await sync(io,A);await sync(io,B);await sync(io,A);await sync(io,B);
 assert.deepEqual(texts(A.s),texts(B.s));
 assert.equal(A.s.charts.life.cells.a00.t,'From A');assert.equal(A.s.charts.life.cells.a01.t,'From B');
 assert.match(JSON.stringify(A.s.charts.life.cells.a02),/A2/);assert.match(JSON.stringify(A.s.charts.life.cells.a02),/B2/);
 on(A,()=>put('life','g',{t:'New name'}));await sync(io,A);
 assert.deepEqual([...io.fs.values()].map(f=>f.name).sort(),['Health.md','Loose thoughts.md','New name.md','Settings.md']);
 on(B,()=>{delete S.charts.health});await sync(io,B);await sync(io,A);
 assert.equal(A.s.charts.health,undefined);
});
test('editing a shared square in the nested file reaches the parent',async()=>{
 const io=remote(),A=device(example());await sync(io,A);
 const[rid,f]=[...io.fs].find(([,f])=>f.name==='Health.md');
 await io.write(rid,f.name,f.text.replace('## Walk every day','## Walk at dawn'));await sync(io,A);
 assert.equal(A.s.charts.life.cells.a01.t,'Walk at dawn');
 assert.match([...io.fs.values()].find(f=>f.name.startsWith('A life')).text,/- Walk at dawn/);
});
test('lists: both devices keep their additions and removals',async()=>{
 const io=remote(),A=device(example()),B=device(example()),L=(...t)=>t.map(t=>({t}));
 on(A,()=>put('life','a00',{t:'Books',l:L('one','two','three'),w:[{t:'start',h:1},{t:'end'}]}));A.s=normalise(A.s);await sync(io,A);await sync(io,B);
 assert.deepEqual(B.s.charts.life.cells.a00,A.s.charts.life.cells.a00);
 on(A,()=>put('life','a00',{...cell('life','a00'),l:[{s:L('one','one and a half','two')}]}));
 on(B,()=>put('life','a00',{...cell('life','a00'),l:[{s:[{t:'zero'},{t:'one',n:'why'},{t:'2'},{t:'three'}]}],w:[{s:[{t:'start'},{t:'end',h:1}]}]}));
 await sync(io,A);await sync(io,B);await sync(io,A);
 assert.deepEqual(A.s.charts.life.cells.a00,B.s.charts.life.cells.a00);
 assert.deepEqual(A.s.charts.life.cells.a00,{t:'Books',l:[{s:[{t:'zero'},{t:'one',n:'why'},{t:'2'},{t:'one and a half'}]}],w:[{s:[{t:'start'},{t:'end',h:1}]}]});
});
test('several paths: each device can work on its own',async()=>{
 const io=remote(),A=device(example()),B=device(example()),P=(t,...s)=>({t,s:s.map(t=>({t}))}),set=(d,...w)=>on(d,()=>put('life','a51',{t:'Arabic',w})),feel=(p,f)=>({...p,f});
 set(A,P('Egyptian','a','b'),P('Levantine','c'),P('Gulf','z'));await sync(io,A);await sync(io,B);
 set(A,P('Egyptian','a','b','b2'),P('Levantine','c'),P('Moroccan'));set(B,feel(P('Egyptian','a0','a','b'),2),P('Levantine','c','d'),P('Gulf','z'),P('Iraqi','q'));
 for(const d of[A,B,A])await sync(io,d);
 const w=A.s.charts.life.cells.a51.w;assert.deepEqual(B.s.charts.life.cells.a51.w,w);
 assert.deepEqual(Object.fromEntries(w.map(p=>[p.t,p.s.map(s=>s.t).join()])),{Egyptian:'a0,a,b,b2',Levantine:'c,d',Iraqi:'q',Moroccan:''});
 assert.equal(w.find(p=>p.t==='Egyptian').f,2);
 assert.match([...io.fs.values()].map(f=>f.text).join(),/\+ Path: Egyptian \{feeling: reaching\}\n    1\. a0/);
});
test('a feeling is seen from every level above it',()=>{
 setS(example());let c='life',k='a51';const seen=[];
 for(const[i,link]of['goal','block','none','goal'].entries()){const x=make({c,k},k[0]==='a'&&link==='block'?'goal':link);seen.push([c,k]);c=x.id;k=i%2?'a23':'p4'}
 put(c,k,{t:'Deep',s:4});put(c,'p7',{t:'Arabic',w:[{t:'Sudanese',f:2,s:[]}]});
 const at=(c,k)=>[...feelingsWithin()(c,k).values()].map(f=>f.n+f.t).sort();
 for(const[a,b]of seen)assert.deepEqual(at(a,b),['2Sudanese','4Deep'],a+b);
 assert.deepEqual(at('life','p5'),['2Sudanese','4Deep']);assert.deepEqual(at('life','p1'),[]);assert.deepEqual(at(c,'p7'),[]);
 put('health','a12',{t:'x',s:5});assert.deepEqual(at('life','a01'),['5x']);assert.deepEqual(at('health','p1'),['5x']);assert.deepEqual(at('life','p0'),['5x']); // through a shared 3x3
 // the same answer, however big things get, and quickly
 for(let i=0;i<150;i++){const ids=Object.keys(S.charts);make({c:ids[i%ids.length],k:'a'+(i%8)+(i%7)},'goal')}
 const t=performance.now(),f=feelingsWithin();for(let p=0;p<81;p++)if(p!==40)f('life',keyAt(p));assert(performance.now()-t<150,'slow');
});
test('loose items and projects survive the trip and merge between devices',async()=>{
 const io=remote(),A=device(example()),B=device(example()),L=(...t)=>t.map(t=>({t}));
 await sync(io,A);await sync(io,B);assert(![...io.fs.values()].some(f=>f.name==='Projects.md'));
 on(A,()=>{S.projects=[{id:'pa',name:'Move: abroad',color:'#112233'}];S.charts.life.p='pa';S.inbox.push({id:'q1',t:'Pack',n:'why\nnot',l:[{s:L('socks','{a}')}],w:[{t:'Visa',f:2,s:[{t:'ask',h:1}]}],s:4,p:'pa'},{id:'q2',l:[{s:L('untitled list')}]})});
 await sync(io,A);await sync(io,B);assert.deepEqual(B.s.inbox,A.s.inbox);assert.equal(B.s.charts.life.p,'pa');assert.deepEqual(B.s.projects,A.s.projects);
 assert.match([...io.fs.values()].find(f=>f.name.startsWith('A life')).text,/project: "Move: abroad"/);
 // renamed here, added to there, in a renamed project
 on(A,()=>{S.inbox.find(x=>x.id==='q1').t='Pack light';S.projects[0].name='Japan'});on(B,()=>{S.inbox.find(x=>x.id==='q1').l[0].s.push({t:'hat'});S.inbox.push({id:'zz',t:'Same'})});
 on(A,()=>S.inbox.push({id:'yy',t:'Same'}));
 for(const d of[A,B,A,B])await sync(io,d);
 assert.deepEqual(texts(A.s),texts(B.s));const q=A.s.inbox.find(x=>x.id==='q1');assert.equal(q.t,'Pack light');assert.equal(q.l[0].s.length,3);assert.equal(A.s.projects[0].name,'Japan');assert.equal(A.s.inbox.filter(x=>x.t==='Same').length,1);
 on(B,()=>{S.projects=[];setS(normalise(S))});await sync(io,B);await sync(io,A);
 assert.deepEqual(A.s.projects,[]);assert.equal(A.s.charts.life.p,undefined);assert(A.s.inbox.some(x=>x.id==='q1'),'things in a deleted project stay');assert(![...io.fs.values()].some(f=>f.name==='Projects.md'));
});
test('loose thoughts saved before they had ids do not double up',async()=>{
 const io=remote(),A=device(example()),B=device(example());B.s.inbox=B.s.inbox.map((t,i)=>({...t,id:'other'+i}));await sync(io,A);
 const old=[...io.fs].find(([,f])=>f.name==='Loose thoughts.md'),text=old[1].text.replace(/ \{id:\w+\}/g,'');await io.write(old[0],old[1].name,text);
 for(const d of[A,B])for(const f of Object.values(d.rec.files))if(f.name==='Loose thoughts.md'){f.text=text;f.rev=''}
 for(const d of[A,B,A,B])await sync(io,d);assert.equal(A.s.inbox.length,2);assert.deepEqual(A.s.inbox,B.s.inbox);
 const s=load([{name:'Loose thoughts.md',text:'---\nharada: thoughts\n---\n- by hand {project: Garden}\n  stray\n  + List\n    - seeds'}]);
 assert.equal(s.projects[0].name,'Garden');assert.deepEqual(s.inbox[0].l,[{s:[{t:'seeds'}]}]);assert.equal(s.inbox[0].n,'stray');assert.equal(s.inbox[0].p,s.projects[0].id);
});
test('the older progress marks become feelings',()=>{
 const c=Object.values(load([{name:'X.md',text:'---\nharada: chart\n---\n# X\n## Piano {stage: just an idea}\n- a {Stage: Part of my life}\n- b {feeling: reaching}\n- c {feeling: Needs care}\n- d {feeling: curious}\n- e {feeling: resting}'}]).charts)[0].cells;
 assert.deepEqual([c.p0,c.a00,c.a01,c.a02,c.a03,c.a04],[{t:'Piano',s:1},{t:'a',s:3},{t:'b',s:2},{t:'c',s:4},{t:'d',s:5},{t:'e',s:6}]);
});
test('named lists: a book moved from one to the other stays moved',async()=>{
 const io=remote(),A=device(example()),B=device(example()),P=(t,...s)=>({t,s:s.map(t=>({t}))}),set=(d,...l)=>on(d,()=>put('life','a51',{t:'Fantasy',l}));
 set(A,P('Read','Earthsea'),P('To read','Piranesi','Jonathan Strange'));await sync(io,A);await sync(io,B);
 set(A,P('Read','Earthsea','Piranesi'),P('To read','Jonathan Strange'));set(B,P('Read','Earthsea'),P('To read','Piranesi','Jonathan Strange','The Hobbit'));
 for(const d of[A,B,A])await sync(io,d);
 assert.deepEqual(A.s.charts.life.cells.a51.l,[P('Read','Earthsea','Piranesi'),P('To read','Jonathan Strange','The Hobbit')]);assert.deepEqual(texts(A.s),texts(B.s));
 assert.match([...io.fs.values()].map(f=>f.text).join(),/\+ List: To read\n    - Jonathan/);
});
test('a list written by hand is read, and stray lines still become notes',()=>{
 const s=load([{name:'X.md',text:'---\nharada: chart\n---\n# X\n+ List\n  - top\n\n## One\n- a\n  + list\n    * first\n\n      > why\n    - second\n  > about a\n  + Path\n    1. go {here}\n    2) on\nstray\n- b'}]);
 const c=Object.values(s.charts)[0].cells;
 assert.deepEqual(c.g.l,[{s:[{t:'top'}]}]);assert.deepEqual(c.a00,{t:'a',l:[{s:[{t:'first',n:'why'},{t:'second'}]}],n:'about a\nstray',w:[{s:[{t:'go',h:1},{t:'on'}]}]});assert.equal(c.a01.t,'b');
});
test('an emptied folder is refilled, not treated as deletion',async()=>{
 const io=remote(),A=device(example());await sync(io,A);io.fs.clear();await sync(io,A);
 assert.equal(Object.keys(A.s.charts).length,3);assert.equal(io.fs.size,5);
});
test('other notes in a folder are never overwritten',async()=>{
 const io=remote(true),A=device(example());io.fs.set('Health.md',{name:'Health.md',text:'my own note',rev:'0'});
 await sync(io,A);await sync(io,A);assert.equal(io.fs.get('Health.md').text,'my own note');assert(io.fs.has('Health 2.md'));
});
test('a nested chart keeps shared text when its parent is deleted elsewhere',async()=>{
 const io=remote(),A=device(example()),B=device(example());await sync(io,A);await sync(io,B);
 on(A,()=>{delete S.charts.life;delete S.charts.health;delete S.charts.japan;make(null,'none')});await sync(io,A);
 on(B,()=>put('health','a20',{t:'new here'}));await sync(io,B);await sync(io,A);
 assert.equal(A.s.charts.life,undefined);assert.equal(A.s.charts.health.cells.p0.t,'Sleep like it matters');assert.equal(A.s.charts.health.cells.a20.t,'new here');
});
test('renaming a horizon on one device does not duplicate it',async()=>{
 const io=remote(),A=device(example()),B=device(example());await sync(io,A);await sync(io,B);
 on(A,()=>{S.horizons[1].name='2027'});on(B,()=>put('life','a77',{t:'x',h:'h2'}));
 await sync(io,A);await sync(io,B);await sync(io,A);
 assert.equal(A.s.horizons.length,4);assert.equal(A.s.charts.life.cells.a77.h,'h2');assert.deepEqual(texts(A.s),texts(B.s));
});
test('an interrupted sync never loses charts',async()=>{
 for(const disk of[false,true])for(let cut=1;cut<8;cut++){
  const io=remote(disk),A=device(example()),B=device(example());
  on(A,()=>{for(const i of[1,2,3])put(make(null,'none').id,'g',{t:'Same'})});await sync(io,A);await sync(io,B);
  on(A,()=>{const first=Object.keys(S.charts).sort().find(id=>S.charts[id].cells.g?.t==='Same');put(first,'g',{t:'Zed'})}); // the others shift up a name
  io.fail=cut;await sync(io,A).catch(()=>{});io.fail=0;
  await sync(io,B);await sync(io,A);await sync(io,B);
  assert.equal(Object.keys(A.s.charts).length,6);assert.deepEqual(texts(A.s),texts(B.s));assert.equal(io.fs.size,8);
 }
});
test('putting a square inside another carries everything beneath it',async()=>{
 setS(example());let at=await putInside('life','a62','a01');assert.deepEqual(at,['health','a13']); // joins what is already there
 at=await putInside('life','a01','a10'); // no chart yet, so one is made
 assert.equal(cell('life','a01').t,undefined);assert.equal(cell(...at).t,'Walk every day');assert.equal(cell(at[0],'g').t,'Finish what I start');
 assert.equal(cell(at[0],'a00').t,'Walk to think');assert.equal(cell('health','a10').t,undefined);
 assert.equal(cell('japan','g').t,'See Japan');assert.deepEqual(S.charts.japan.parent,{c:at[0],k:'a03'});assert.equal(roomIn('life','a00').full,true);
 assert.deepEqual(await putInside('life','a11','a10'),[at[0],'p1']); // the next free one
 assert.deepEqual(roomIn('life','p1').at,['life','a11']);assert.equal(canEnter('life','a12','p1'),false);assert.equal(roomIn('life','p2').full,true);
});
test('a square\u2019s own chart and the 3x3 around it are the same squares',async()=>{
 const start=()=>{setS(example());delete S.charts.health;const x=make({c:'life',k:'a51'},'goal');put(x.id,'p0',{t:'Arabic',n:'why'});put(x.id,'a00',{t:'Alphabet'});return x.id};
 const id=start();assert.equal(joinRings(),false); // nothing to join until the area has a chart
 const e=await blockChart('life',5);assert.equal(joinRings(),true);
 assert.equal(cell(e,'a10').t,'Arabic');assert.equal(cell(id,'p0').n,'why');assert.equal(cell(id,'a00').t,'Alphabet');assert.equal(cell(id,'g').t,'Speak a second language');
 assert.equal(joinRings(),false);assert.deepEqual(clone(normalise(S)).charts,clone(S.charts));
 put(e,'a11',{t:'Latin'});assert.equal(cell(id,'p1').t,'Latin');
 const n=makeOwn('life','a52');put(n.id,'p3',{t:'x'});assert.equal(cell(e,'a23').t,'x'); // made later, joined at once
 await relink(id,'goal');assert.equal(joinRings(),false); // someone's own choice to part them is kept
 const other=start(),f=await blockChart('life',5);put(f,'a10',{t:'Already here'});assert.equal(joinRings(),false);assert.equal(cell(other,'p0').t,'Arabic');
 // two devices joining the same charts agree
 start();await blockChart('life',5);const io=remote(),A=device(S),B=device(S);await sync(io,A);await sync(io,B);
 on(A,joinRings);on(B,joinRings);for(const d of[A,B,A])await sync(io,d);assert.deepEqual(texts(A.s),texts(B.s));assert.match(JSON.stringify(A.s.charts),/Arabic/);
});
test('random moves never lose or repeat a word',async()=>{
 let seed=3;const rnd=n=>(seed=(seed*1103515245+12345)&0x7fffffff)%n;
 const said=()=>Object.values(S.charts).flatMap(x=>Object.entries(x.cells).filter(([k])=>x.link==='none'?k!=='g':true).map(([,v])=>v.t)).filter(Boolean).sort();
 let moved=0;
 for(let run=0;run<150;run++){
  setS(example());const words=said();
  for(let i=0;i<25;i++){const ids=Object.keys(S.charts),c=ids[rnd(ids.length)],a=keyAt(rnd(81)),b=keyAt(rnd(81));
   if(canEnter(c,a,b)&&!roomIn(c,b).full){if(await putInside(c,a,b))moved++}
   else if(a!==b&&a[0]==='a'&&b[0]==='a'&&isFree(c,b)&&await relocate(c,a,[c,b]))moved++;
   if(rnd(4)===0)joinRings();
   assert.deepEqual(said(),words,`run ${run} step ${i} ${c} ${a} ${b}`);
   assert.deepEqual(clone(normalise(S)).charts,clone(S.charts),'links stay valid');
   for(const x of Object.values(S.charts))if(x.parent)assert(x.parent.c in S.charts);
  }
 }
 assert(moved>300,'moved '+moved);
});
test('items hold lists, paths, links and charts to any depth',async()=>{
 setS(example());const x=make(null,'none');x.cells.g={t:'Dune'};
 const deep={t:'{here}',s:2,c:'#aabbcc',z:'h2',u:['https://a.org/{x}?q=1'],n:'one\n+ List\n  - no',l:[{t:'In',s:[{t:'a -> [[X]]',w:[{t:'P',f:1,s:[{t:'s1'},{t:'s2 {chart: life}',h:1,s:3,n:'n',l:[{s:[{t:'end'}]}]},{t:'s3'}]}]},{t:'b',x:x.id}]},{s:[{t:'c'}]}]};
 put('life','a00',{t:'Books',u:['https://b.org'],l:[{t:'Read',s:[deep,{t:'after'}]}],w:[{s:[clone(deep),{t:'last',h:1}]}]});S.inbox.push({id:'zz',t:'L',l:[{s:[clone(deep)]}]});
 const want=clone(normalise(S)),got=load([...toFiles().values()]);assert.deepEqual(got.charts,want.charts);assert.deepEqual(got.inbox,want.inbox);
 assert.equal(holders().get(x.id).c,'life');assert.equal(holders().get(x.id).path.length,2);assert(under('life').includes(x.id));
 assert.deepEqual([...feelingsWithin()('life','a00').values()].map(f=>f.n).sort(),[1,1,2,2,3,3]);
 const io=remote(),A=device(S),B=device(S);await sync(io,A);await sync(io,B);
 const inner=()=>getAt({c:'life',k:'a00',path:[['l',0,0]]});
 on(A,()=>setAt({c:'life',k:'a00',path:[['l',0,0],['l',0,1]]},{t:'b',n:'mine',x:x.id}));on(B,()=>setAt({c:'life',k:'a00',path:[['l',0,0]]},{...inner(),l:[...inner().l,{t:'New',s:[{t:'z'}]}]}));
 for(const d of[A,B,A])await sync(io,d);assert.deepEqual(texts(A.s),texts(B.s));setS(A.s);assert.equal(inner().l[0].s[1].n,'mine');assert.equal(inner().l.length,3);
});
test('unsafe links are dropped',()=>{setS(example());put('life','a00',{t:'x',u:['javascript:alert(1)','https://ok.org','data:text/html,x']});assert.deepEqual(normalise(S).charts.life.cells.a00.u,['https://ok.org'])});
test('things turn into other things and back without losing anything',()=>{
 const said=()=>{const r=[];for(const x of Object.values(S.charts))for(const[k,v]of Object.entries(x.cells))r.push(v.t);for(const v of S.inbox)r.push(v.t);eachPlace(v=>eachItem(v,i=>r.push(i.t)));return new Set(r.filter(Boolean))};
 const valid=()=>assert.deepEqual(clone(normalise(S)),clone(S));
 // a whole nested chart into a list and back
 setS(example());const all=said(),before=clone(S.charts.japan);let at=foldChart('japan','l');
 assert.equal(at.k,'a62');let v=cell('life','a62');assert.equal(v.l[0].s.length,5);assert.equal(v.l[0].s[0].l[0].s[0].t,'Slow down');assert.deepEqual(said(),all);valid();
 let[c,k]=unfold(at,'l',0);assert.equal(k,'p0');assert.deepEqual(S.charts[c].cells,before.cells);assert.deepEqual(S.charts[c].parent,before.parent);assert.equal(cell('life','a62').l,undefined);valid();
 // a shared 3×3, with a level beneath it
 setS(example());at=foldChart('health','l');v=cell('life','p0');assert.equal(v.l[0].s.length,8);assert.equal(v.l[0].s[0].l[0].s[0].t,'Dark, cool bedroom');assert.equal(S.charts.health,undefined);assert.equal(cell('life','a00').t,undefined);assert.deepEqual(said(),all);valid();
 // the whole top chart becomes a loose item, with its charts still charts
 setS(example());at=foldChart('life','w');assert(at.loose);const L=S.inbox.find(x=>x.id===at.loose);assert.equal(L.w[0].s[0].h,1);assert.equal(L.w[0].s.length,8);assert.equal(L.w[0].s[6].l[0].s[2].x,'japan');assert.deepEqual(said(),all);valid();
 assert.equal(holders().get('japan').loose,at.loose);
 [c]=unfold(at,'w',0);assert.equal(nameOf(c),'A life that feels like my own');assert.deepEqual(S.charts.japan.parent,{c,k:'a62'});assert.equal(S.charts.japan.link,'goal');assert.deepEqual(said(),all);valid();
 // too many
 setS(example());put('life','a21',{t:'Many',l:[{s:EIGHT.concat(8).map(i=>({t:'i'+i}))}]});assert.deepEqual(canUnfold({c:'life',k:'a21'},'l',0),{n:9,free:8,ok:false});
 put('life','p7',{t:'Inner life',l:[{s:[{t:'x'}]}]});assert.equal(canUnfold({c:'life',k:'p7'},'l',0).free,0);
 // an item into a chart of its own, a list into a path, a square into an item
 setS(example());put('life','a01',{t:'Books',l:[{t:'Read',s:[{t:'Dune',l:[{t:'Parts',s:[{t:'one'},{t:'two'}]}]}]}]});at={c:'life',k:'a01',path:[['l',0,0]]};
 [c]=unfold(at,'l',0);assert.equal(getAt(at).x,c);assert.equal(nameOf(c),'Dune');assert.equal(cell(c,'p1').t,'two');assert.match(getAt(at).n,/Parts/);valid();
 assert.equal(turnGroup({c:'life',k:'a01'},'l',0),0);assert.equal(cell('life','a01').w[0].s[0].h,1);
 const r=intoGroup({c:'life',k:'p6'},{c:'life',k:'a01',f:'w',i:0});assert.equal(r.row,1);const got=getAt({...r,path:[['w',0,1]]});assert.equal(got.t,'Adventure');assert.equal(got.l[0].s[2].x,'japan');valid();
 const snap=JSON.stringify(S);assert.equal(intoGroup({c:'life',k:'a01'},{c:'life',k:'a01',f:'w',i:0}),null);assert.equal(JSON.stringify(S).replace(',"$":1',''),snap);
 // an item back to a square, with its chart
 const it=takeAway({c:'life',k:'a01',path:[['w',0,0]]});plant(it,'life','p6');assert.equal(S.charts[c].parent.k,'p6');assert.equal(S.charts[c].link,'block');assert.equal(cell('life','a60').t,'one');valid();
 const id=toLoose({c:'life',k:'p6'});assert.equal(S.inbox[0].id,id);assert.equal(S.inbox[0].l[0].s[0].t,'one');valid();
});
test('things dropped onto each other nest, and never into themselves',()=>{
 const P=n=>({c:'life',k:'a21',path:n.map(x=>['l',...x])}),valid=()=>assert.deepEqual(clone(normalise(S)),clone(S));
 setS(example());put('life','a21',{t:'Books',l:[{t:'Read',s:[{t:'a'},{t:'b',n:'x'},{t:'c'}]},{t:'Later',s:[{t:'d'}]}]});
 nestIn(P([[0,0]]),P([[0,2]]),'l');let v=cell('life','a21');assert.deepEqual(v.l[0].s.map(i=>i.t),['b','c']);assert.equal(v.l[0].s[1].l[0].s[0].t,'a');
 nestIn(P([[0,0]]),P([[0,1]]),'l');v=cell('life','a21');assert.deepEqual(v.l[0].s[0].l[0].s,[{t:'a'},{t:'b',n:'x'}]);valid();
 const was=JSON.stringify(S);assert.equal(intoGroup(P([[0,0]]),{...P([[0,0]]),f:'l',i:0}),null);assert.equal(JSON.stringify(S).replace(',"$":1',''),was);
 assert.equal(nestGroup({c:'life',k:'a21'},'l',0,1),0);v=cell('life','a21');assert.equal(v.l.length,1);assert.equal(v.l[0].s[1].t,'Read');assert.equal(v.l[0].s[1].l[0].s[0].t,'c');valid();
 put('life','a22',{t:'P',w:[{s:[{t:'1',h:1},{t:'2'}]}]});nestIn({c:'life',k:'a22',path:[['w',0,0]]},{c:'life',k:'a22',path:[['w',0,1]]},'w');v=cell('life','a22');assert.equal(v.w[0].s[0].h,1);assert.equal(v.w[0].s[0].w[0].s[0].h,1);valid();
 nestIn({loose:'t1'},{loose:'t2'},'l');assert.equal(S.inbox.length,1);assert.equal(S.inbox[0].l[0].s[0].t,'What did I love doing at twelve?');valid();
 const x=make(null,'none');x.cells={g:{t:'Music',n:'why',l:[{s:[{t:'z'}]}]},p0:{t:'Piano'},a00:{t:'Scales'}};assert.equal(nestChart(x.id,'life'),null);
 const y=make(null,'none');y.cells.g={t:'Top'};assert.deepEqual(nestChart(x.id,y.id),[y.id,'p0']);assert.equal(cell(y.id,'a00').t,'Piano');assert.equal(cell(x.id,'a00').t,'Scales');assert.equal(cell(y.id,'p0').n,'why');assert.equal(nestChart(y.id,x.id),null);valid();
});
test('a list shows others, wherever they go, and on every device',async()=>{
 const L=(...t)=>t.map(t=>({t})),top={c:'life',k:'g'},show=()=>shownIn(cell('life','g').l[0]).map(x=>x.g?x.g.s.map(i=>i.t).join():null).sort();
 const io=remote(),A=device(example()),B=device(example());await sync(io,A);await sync(io,B);
 on(A,()=>{put('life','a00',{t:'Sleep',l:[{t:'To read',s:L('a','b')}]});put('health','a12',{t:'Meals',l:[{s:[{t:'deep',l:[{t:'To read',s:L('c')}]}]}]});put('life','g',{t:'Life',l:[{t:'All',s:L('own')}]});
  assert(beneath({c:'health',k:'a12'},top));assert(beneath({c:'health',k:'a12'},{c:'life',k:'a01'}));assert(beneath({c:'life',k:'a01'},{c:'life',k:'p0'}));assert(!beneath({c:'life',k:'a01'},{c:'life',k:'p1'}));assert(!beneath({loose:'t1'},top));
  linkLists(top,0,[{c:'life',k:'a00',f:'l',i:0},{c:'health',k:'a12',path:[['l',0,0]],f:'l',i:0}]);assert.deepEqual(show(),['a,b','c']);assert.equal(sizeOf(cell('life','g').l[0]),4);assert.deepEqual(clone(normalise(S)),clone(S))});
 await sync(io,A);await sync(io,B);on(B,()=>{assert.deepEqual(show(),['a,b','c']);
  const v=cell('life','a00');put('life','a00',{});put('life','a77',{...v,l:[{...v.l[0],t:'Renamed',s:L('a','b','new')}]});assert.deepEqual(show(),['a,b,new','c'])});
 on(A,()=>{const at={c:'health',k:'a12',path:[['l',0,0]]};setAt(at,{...getAt(at),l:[{...getAt(at).l[0],s:[]}]});nestIn({loose:'t1'},at,'l')}); // it can be empty for a while
 await sync(io,A);await sync(io,B);await sync(io,A);for(const d of[A,B])on(d,()=>assert(show().includes('a,b,new')&&show().length===2));
 on(A,()=>{ // circles end, nothing twice, and a list that goes says so
  linkLists({c:'life',k:'a77'},0,[{...top,f:'l',i:0}]);assert.equal(show().length,2);assert.equal(shownIn(cell('life','a77').l[0]).length,2);
  put('life','a77',{});assert(show().includes(null));linkLists(top,0,[]);let n=0;eachPlace(v=>eachGroup(v,g=>n+=!!(g.id||g.r)));assert.equal(n,0)});
});
test('a list can always include others by name, kind or parent, and leave one out',async()=>{
 const L=(...t)=>t.map(t=>({t})),top={c:'life',k:'g'},g=()=>cell('life','g').l[0],show=()=>shownIn(g()).map(x=>x.g.s.map(i=>i.t).join()),io=remote(),A=device(example()),B=device(example());await sync(io,A);await sync(io,B);
 on(A,()=>{put('life','g',{t:'Life',l:[{t:'All',s:[]}]});put('life','p1',{t:'Craft',l:[{t:'To Read',s:L('one')},{t:'Ideas',s:L('two')}]});put('health','a12',{t:'Meals',l:[{t:'to read',s:L('three')}],w:[{t:'Way',s:[{t:'go',h:1}]}]});S.inbox[0].l=[{t:'To read',s:L('loose')}];
  linkLists(top,0,[],{always:['=to read']});assert.deepEqual(show(),['three','one']);
  put('life','a50',{t:'New',l:[{t:'To read',s:L('joined')}]});assert.deepEqual(show(),['three','one','joined']);
  linkLists(top,0,[],{always:['=to read'],except:[{c:'life',k:'p1',f:'l',i:0}]});assert.deepEqual(show(),['three','joined']);
  linkLists(top,0,[],{always:['*w']});assert.deepEqual(show(),['go']);linkLists(top,0,[],{always:['*l','*w']});assert.deepEqual(show().sort(),['go','joined','one','three','two']);
  // a loose list with everything its items lead to, now or later
  const loose={loose:'t1',f:'l',i:0};linkLists(top,0,[loose],{deep:[loose]});assert.deepEqual(show(),['loose']);
  setAt({loose:'t1',path:[['l',0,0]]},{t:'loose',l:[{s:L('under')}]});assert.deepEqual(show(),['loose','under']);assert.deepEqual(clone(normalise(S)),clone(S))});
 await sync(io,A);await sync(io,B);on(B,()=>{assert.deepEqual(show(),['loose','under']);assert.deepEqual(g(),A.s.charts.life.cells.g.l[0])});
 on(A,()=>linkLists(top,0,[],{always:['*l','=to read'],except:[{c:'life',k:'p1',f:'l',i:1}]}));await sync(io,A);await sync(io,B);on(B,()=>{assert.deepEqual(g(),A.s.charts.life.cells.g.l[0]);assert.deepEqual(show(),['three','one','joined'])});
});
test('items move, swap and are added across lists',()=>{
 setS(example());const L=(...t)=>t.map(t=>({t})),A={c:'life',k:'a21',f:'l',i:0},B={c:'life',k:'a22',f:'w',i:0},at=(p,n,...m)=>{const{f,i,...q}=p;return{...q,path:[[f,i,n],...m]}},say=p=>getAt(p)[p.f][p.i].s.map(i=>i.t+(i.h?'*':'')).join();
 put('life','a21',{t:'A',l:[{s:L('a','b','c')}]});put('life','a22',{t:'B',w:[{s:[{t:'1',h:1},{t:'2'}]}]});
 assert.equal(moveInto(at(A,0),A,3).row,2);assert.equal(say(A),'b,c,a');moveInto(at(A,2),A,0);assert.equal(say(A),'a,b,c');
 moveInto(at(A,1),B,1);assert.equal(say(A),'a,c');assert.equal(say(B),'1*,b,2');moveInto(at(B,0),A);assert.equal(say(A),'a,c,1');
 put('life','a22',{t:'B',w:[{s:[{t:'1',h:1},{t:'2'}]}]});swapItems(at(A,0),at(B,0));assert.equal(say(A),'1,c,1');assert.equal(say(B),'a*,2');swapItems(at(B,0),at(B,1));assert.equal(say(B),'2,a*');
 setAt(at(A,0),{t:'x',l:[{s:L('y')}]});assert.equal(swapItems(at(A,0),at(A,0,['l',0,0])),null);
 assert(addTo(A,['new',' ','two']));assert.equal(say(A),'x,c,1,new,two');assert.deepEqual(clone(normalise(S)),clone(S));
});
test('random edits on three devices always converge',async()=>{
 let seed=7;const rnd=n=>(seed=(seed*1103515245+12345)&0x7fffffff)%n;
 for(let run=0;run<400;run++){
  const io=remote(run%2===0),D=[1,2,3].map(()=>device(example()));let n=0;
  for(const d of D)await sync(io,d);
  for(let step=0;step<25;step++){
   const d=D[rnd(3)];setS(d.s);
   const ids=Object.keys(S.charts),id=ids[rnd(ids.length)],k=['g','p'+rnd(3),'a'+rnd(3)+rnd(3)][rnd(3)];
   switch(rnd(16)){
    case 15:{ // one list shows another, or stops
     const all=[],look=(v,p)=>v.l?.forEach((g,i)=>all.push({...p,f:'l',i}));eachPlace((v,p)=>{look(v,p);eachItem(v,(x,path)=>look(x,{...p,path}))});if(all.length<2)break;
     const a=all[rnd(all.length)],b=all[rnd(all.length)];const c=all[rnd(all.length)];linkLists(a,a.i,a===b?[]:[b],{always:[[],['*l'],['=a','*w']][rnd(3)],deep:rnd(3)?[]:[b],except:rnd(3)?[]:[c]});setS(normalise(S));break}
    case 9:if(rnd(2)&&S.projects.length)S.projects.splice(rnd(S.projects.length),1);else S.projects.push({id:'p'+d.rec.root+ ++n,name:['Home','Work'][rnd(2)],color:'#445566'});setS(normalise(S));break;
    case 10:{const pj=S.projects[rnd(S.projects.length||1)]?.id,x=S.inbox[rnd(S.inbox.length||1)];if(rnd(2)&&x){if(pj)x.p=pj;x.l=[...(x.l||[]),{t:['','Read'][rnd(2)],s:[{t:'l'+rnd(4)}]}]}else for(const y of Object.values(S.charts))if(!y.parent&&pj)y.p=pj;setS(normalise(S));break}
    case 11:if(S.inbox.length){const x=S.inbox[rnd(S.inbox.length)];if(rnd(2))x.t='re '+rnd(5);else S.inbox=S.inbox.filter(y=>y!==x)}break;
    case 7:case 8:{const v=cell(id,k),f=rnd(2)?'l':'w',ways=(v[f]||[]).map(p=>({...p})),wi=ways?rnd(3):0,x=((ways?ways[wi]?.s:v.l)||[]).map(i=>({...i})),at=rnd(x.length+1);
     if(rnd(3)&&x.length)x.splice(at,1);else if(rnd(2)&&x[at])x[at].n='n'+n++;else x.splice(at,0,{t:'item'+rnd(5)});
     if(f==='w')x.forEach((i,j)=>{delete i.h;if(j===at)i.h=1});if(ways){if(wi<ways.length)ways[wi].s=x;else ways.push({t:['','A','B'][rnd(3)],s:x})}
     put(id,k,{...v,[f]:ways?tidyGroups(ways,f==='w'):x});break}
    case 12:case 13:{ // something inside an item, sometimes a chart
     const v=cell(id,k),f=['l','w'].find(f=>v[f]?.some(g=>g.s.length));if(!f)break;
     const all=[];eachItem(v,(i,p)=>all.push([i,p]));const[i,p]=all[rnd(all.length)],at={c:id,k,path:p};
     if(rnd(4)===0){const x=make(null,'none');x.cells.g={t:'in '+n++};setAt(at,{...i,x:x.id})}
     else setAt(at,rnd(3)?{...i,s:rnd(7),l:[...(i.l||[]),{t:['','A'][rnd(2)],s:[{t:'sub'+rnd(4),n:rnd(2)?'deep '+n:''}]}]}:{...i,u:['https://x.org/'+rnd(3)],c:'#aabbcc',z:'h'+(1+rnd(4))});
     setS(normalise(S));break}
    case 14:{const c=[...Object.keys(S.charts)],x=c[rnd(c.length)];if(c.length>2&&rnd(2))foldChart(x,rnd(2)?'l':'w');else{const v=cell(id,k),f=v.l?'l':v.w?'w':'';if(f&&canUnfold({c:id,k},f,0).ok)unfold({c:id,k},f,0)}setS(normalise(S));break}
    case 0:if(k!=='g')make({c:id,k},k[0]==='p'&&rnd(2)?'block':'goal');break;
    case 1:if(ids.length>2)delete S.charts[id];setS(normalise(S));break;
    case 2:if(S.charts[id].parent)await relink(id,['none','goal'][rnd(2)]);break;
    case 3:S.inbox.push({id:'t'+ ++n,t:'thought '+n});break;
    default:put(id,k,rnd(5)?{s:rnd(7),t:['same','Same','other'][rnd(3)]+rnd(4),n:rnd(3)?'':'note '+n++,h:'h'+(1+rnd(4))}:{});
   }
   d.s=S;if(rnd(2))await sync(io,d);
  }
  for(let i=0;i<4;i++)for(const d of D)await sync(io,d);
  assert.deepEqual(texts(D[0].s),texts(D[1].s),'run '+run);assert.deepEqual(texts(D[1].s),texts(D[2].s),'run '+run);
  const size=io.fs.size;setS(D[0].s);assert.equal(size,toFiles().size,'no leftover files, run '+run);
 }
});
