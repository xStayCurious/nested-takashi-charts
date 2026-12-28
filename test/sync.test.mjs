import test from 'node:test';
import assert from 'node:assert/strict';
import {S,setS,example,defaults,normalise,make,put,cell,relink,EIGHT} from '../public/model.js';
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
 const nasty=['(empty)','a {b}','{This year}','a -> [[X]]','back\\slash \\{','line one\nline two','<br>','# head','- item','> q','[ ] todo','{#aabbcc}','{stage: just an idea}','x\\','---'];
 setS({...defaults(),charts:{}});const c=make(null,'none');
 nasty.forEach((t,i)=>put(c.id,'a'+(i>>3)+(i&7),{t,n:nasty.slice(i).join('\n')+'\n\n  end',c:i%2?'#aabbcc':'',s:i%4,h:i%3?'h2':''}));
 put(c.id,'p5',{c:'#112233'});
 const s=clone(S);assert.deepEqual(load([...toFiles().values()]).charts,s.charts);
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
test('random edits on three devices always converge',async()=>{
 let seed=7;const rnd=n=>(seed=(seed*1103515245+12345)&0x7fffffff)%n;
 for(let run=0;run<400;run++){
  const io=remote(run%2===0),D=[1,2,3].map(()=>device(example()));let n=0;
  for(const d of D)await sync(io,d);
  for(let step=0;step<25;step++){
   const d=D[rnd(3)];setS(d.s);
   const ids=Object.keys(S.charts),id=ids[rnd(ids.length)],k=['g','p'+rnd(3),'a'+rnd(3)+rnd(3)][rnd(3)];
   switch(rnd(7)){
    case 0:if(k!=='g')make({c:id,k},k[0]==='p'&&rnd(2)?'block':'goal');break;
    case 1:if(ids.length>2)delete S.charts[id];setS(normalise(S));break;
    case 2:if(S.charts[id].parent)await relink(id,['none','goal'][rnd(2)]);break;
    case 3:S.inbox.push({id:'t'+ ++n,t:'thought '+n});break;
    default:put(id,k,rnd(5)?{s:rnd(4),t:['same','Same','other'][rnd(3)]+rnd(4),n:rnd(3)?'':'note '+n++,h:'h'+(1+rnd(4))}:{});
   }
   d.s=S;if(rnd(2))await sync(io,d);
  }
  for(let i=0;i<4;i++)for(const d of D)await sync(io,d);
  assert.deepEqual(texts(D[0].s),texts(D[1].s),'run '+run);assert.deepEqual(texts(D[1].s),texts(D[2].s),'run '+run);
  const size=io.fs.size;setS(D[0].s);assert.equal(size,toFiles().size,'no leftover files, run '+run);
 }
});
