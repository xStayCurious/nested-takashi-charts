// Two-way sync between the app and a folder of Markdown files.
// Each file is compared with the copy both sides last agreed on (the base), so edits made
// on two devices are merged square by square. When both changed one square, both texts are kept.
import {S,setS,defaults,normalise,cell,put,isExample,EIGHT,tidy,tidyGroups,tidyLinks,eachItem} from './model.js';
import {toFiles,parseFile,mirrored,horizonToken,hash,SETTINGS,THOUGHTS,PROJECTS} from './markdown.js';

const KEYS=['g',...EIGHT.map(i=>'p'+i),...EIGHT.flatMap(i=>EIGHT.map(j=>'a'+i+j))];
/* What an item holds beyond its text and notes. */
const links=u=>tidyLinks(u).join(' ');
const inner=i=>[i.s||0,i.x||'',i.c||'',i.z||'',links(i.u),flatGroups(i.l),flatGroups(i.w,true)];
const flat=(l,path)=>l?JSON.stringify(tidy(l,path).map(i=>[i.t||'',(i.n||'').trim(),i.h||0,...inner(i)])):'[]';
const flatGroups=(w,path)=>w?JSON.stringify(tidyGroups(w,path).map(p=>[p.t||'',flat(p.s,path),p.f||0,p.id||'',...['r','a','d','e'].map(f=>(p[f]||[]).join('|'))])):'[]';
const canon=v=>v?[(v.t||'').trim(),(v.n||'').trim(),v.h||'',(v.c||'').toLowerCase(),v.s||0,flatGroups(v.l),flatGroups(v.w,true),links(v.u)]:['','','','',0,'[]','[]',''];
const eq=(a,b)=>JSON.stringify(canon(a))===JSON.stringify(canon(b));
const three=(l,r,b)=>l===r||r===b?l:l===b?r:undefined;

const mergeLinks=(l,r,b)=>{const[L,R,B]=[l,r,b].map(tidyLinks);return[...R.filter(u=>L.includes(u)||!B.includes(u)),...L.filter(u=>!R.includes(u)&&!B.includes(u))]};
const mergeIds=(L=[],R=[],B=[])=>[...R.filter(u=>L.includes(u)||!B.includes(u)),...L.filter(u=>!R.includes(u)&&!B.includes(u))];
/* Two devices changed one list: keep what either added, drop what either removed. An edited line counts as a new one,
   so if both edited the same line both versions stay. Lists inside an item are merged in turn. */
function mergeList(l,r,b,path){
 const keyed=x=>{const n={},m=new Map();for(const i of tidy(x,path)){const t=i.t||'';n[t]=(n[t]||0)+1;m.set(n[t]+' '+t,i)}return m};
 const[L,R,B]=[l,r,b].map(keyed),note=i=>(i?.n||'').trim(),as=(x,y)=>JSON.stringify([note(x),inner(x)])===JSON.stringify([note(y),inner(y)]),out=[],here=m=>[...m].find(([,i])=>i.h)?.[0]||'';
 for(const[k,x]of R){const y=L.get(k),o=B.get(k);
  if(!y&&o&&as(x,o))continue; // removed here, untouched there
  let n=y?three(note(y),note(x),note(o)):note(x);
  if(n===undefined)n=note(y).includes(note(x))?note(y):note(x).includes(note(y))?note(x):note(y)+'\n\n'+note(x);
  const i=y?{t:x.t,n,s:three(y.s||0,x.s||0,o?.s||0)??y.s,x:three(y.x||'',x.x||'',o?.x||'')??y.x,c:three(y.c||'',x.c||'',o?.c||'')??y.c,z:three(y.z||'',x.z||'',o?.z||'')??y.z,u:mergeLinks(y.u,x.u,o?.u),l:mergeGroups(y.l,x.l,o?.l),w:mergeGroups(y.w,x.w,o?.w,true)}:{...x,n};
  out.push([k,i])}
 [...L].forEach(([k,x],at,all)=>{const o=B.get(k);if(R.has(k)||o&&as(x,o))return;
  const prev=at?out.findIndex(([q])=>q===all[at-1][0]):-1;out.splice(at&&prev<0?out.length:prev+1,0,[k,x])}); // after the line it followed here
 const h=three(here(L),here(R),here(B))??here(L);
 return out.map(([k,i])=>{const o={};for(const f of['t','n','s','x','c','z','u','l','w'])if(Array.isArray(i[f])?i[f].length:i[f])o[f]=i[f];if(path&&k===h)o.h=1;return o});
}
/* Lists and paths are matched by name, then merged item by item. */
function mergeGroups(l,r,b,path){
 const keyed=x=>{const n={},m=new Map();for(const p of tidyGroups(x,path)){const t=p.t||'';n[t]=(n[t]||0)+1;m.set(n[t]+' '+t,p)}return m};
 const[L,R,B]=[l,r,b].map(keyed),out=[],same=(p,q)=>flatGroups([p],path)===flatGroups([q],path);
 for(const[k,p]of R){const q=L.get(k),o=B.get(k);if(!q&&o&&same(p,o))continue;out.push(q?{...p,f:three(q.f||0,p.f||0,o?.f||0)??q.f,id:three(q.id||'',p.id||'',o?.id||'')??p.id,...Object.fromEntries(['r','a','d','e'].map(f=>[f,mergeIds(q[f],p[f],o?.[f])])),s:mergeList(q.s,p.s,o?.s,path)}:p)}
 for(const[k,p]of L){const o=B.get(k);if(!R.has(k)&&!(o&&same(p,o)))out.push(p)}
 return out;
}
function mergeCell(l,r,b){
 if(eq(l,r)||eq(r,b))return l;
 if(eq(l,b))return r;
 const[L,R,B]=[l,r,b].map(canon),o={};
 let t=three(L[0],R[0],B[0]),n=three(L[1],R[1],B[1]),extra='';
 if(t===undefined){t=L[0]||R[0];if(L[0]&&R[0])extra='Other version: '+R[0]}
 if(n===undefined)n=L[1].includes(R[1])?L[1]:R[1].includes(L[1])?R[1]:L[1]+'\n\n'+R[1];
 if(extra&&!n.includes(extra))n=(n?n+'\n\n':'')+extra;
 const h=three(L[2],R[2],B[2])??L[2],c=three(L[3],R[3],B[3])??L[3],s=three(L[4],R[4],B[4])??L[4];
 if(t)o.t=t;if(n)o.n=n;if(h)o.h=h;if(c)o.c=c;if(s)o.s=s;
 for(const[f,i]of[['l',5],['w',6]]){const x=three(L[i],R[i],B[i]),v=x===undefined?mergeGroups(l?.[f],r?.[f],b?.[f],f==='w'):x===L[i]?l?.[f]:r?.[f];if(v?.length)o[f]=v}
 const u=mergeLinks(l?.u,r?.u,b?.u);if(u.length)o.u=u;
 return o;
}
/* Horizons and projects: merged by id, one property at a time. */
function mergeNamed(L,R,B){
 const by=l=>new Map((l||[]).map(h=>[h.id,h])),lm=by(L),rm=by(R),bm=by(B),s=JSON.stringify;
 return[...new Set([...rm.keys(),...lm.keys()])].map(id=>{const l=lm.get(id),r=rm.get(id),b=bm.get(id);
  if(l&&r)return B?{id,name:three(l.name,r.name,b?.name)??l.name,color:three(l.color,r.color,b?.color)??l.color}:r;
  const x=l||r;return b&&s(x)===s(b)?null:x}).filter(Boolean);
}
/* Loose items written before they had ids take one from the same text elsewhere, so nothing doubles up. */
function giveIds(R,B,L){
 const words=v=>(v.t||'').trim();
 const lend=(list,...from)=>{const used=new Set(list.map(v=>v.id).filter(Boolean));
  for(const v of list)if(!v.id){const t=words(v),hit=from.flatMap(l=>l||[]).find(o=>o.id&&t&&words(o)===t&&!used.has(o.id));
   let id=hit?.id||'n'+hash(t);while(used.has(id))id+='x';v.id=id;used.add(id)}};
 if(R)lend(R,L,B);if(B)lend(B,R,L);
 // The same thought written down on two devices is one thought.
 if(R){const known=new Set([...R,...B||[]].map(v=>v.id)),taken=new Set(L.map(v=>v.id));
  for(const v of L)if(!known.has(v.id)&&words(v)){const hit=R.find(o=>words(o)===words(v)&&!taken.has(o.id));if(hit){v.id=hit.id;taken.add(hit.id)}}}
}
const meta=p=>JSON.stringify([p.parentId||'',p.k||'',p.link]);
const sameChart=(a,b)=>a&&b&&meta(a)===meta(b)&&(a.p||'')===(b.p||'')&&JSON.stringify(a.fm)===JSON.stringify(b.fm)&&KEYS.every(k=>eq(a.cells[k],b.cells[k]));

/* Bring remote files into S, then say what must be written back.
   remote: [{rid,name,rev,text}] (or already parsed as p); base: {key:{rid,rev,name,text}}. */
export function reconcile(remote,base={},{mergeCopies=false}={}){
 const R=new Map(),copies=[],foreign=new Set();
 for(const f of remote){
  const p=f.p||parseFile(f.name,f.text);
  if(!p){foreign.add(f.name.toLowerCase());continue}
  const e={...f,p},old=R.get(p.key);
  if(!old)R.set(p.key,e);
  else{ // Two files for one chart: keep the known one, or else the first listed.
   const known=!mergeCopies&&base[p.key]?.rid===f.rid;
   if(known)R.set(p.key,e);
   copies.push(known?old:e);
  }
 }
 if(!mergeCopies)for(const c of copies)foreign.add(c.name.toLowerCase());
 if(!R.size)base={}; // An emptied or new folder is never a reason to delete everything here.

 const before=toFiles(foreign),B=new Map(),L=new Map();
 for(const k in base){const p=parseFile(base[k].name,base[k].text);if(p)B.set(k,p)}
 for(const[k,f]of before)L.set(k,parseFile(f.name,f.text));

 // Horizon names can change on another device, so look in every known list before adding one.
 const lists=[S.horizons,R.get(SETTINGS)?.p.horizons||[],B.get(SETTINGS)?.horizons||[]].map(l=>[...l]);
 const added=[];
 const finder=(t,lists,added)=>{for(const l of[...lists,added])for(const h of l)if(horizonToken(h,l).toLowerCase()===t.toLowerCase()||'id:'+h.id===t)return h.id;
  if(/^id:/i.test(t))return'';
  const h={id:'n'+hash(t.toLowerCase()),name:t.slice(0,60),color:'#7a7484'};added.push(h);return h.id};
 const horizon=t=>finder(t,lists,added);
 const name=v=>{if(v.hz){const h=horizon(v.hz);if(h)v.h=h;delete v.hz}eachItem(v,i=>{if(i.hz){const h=horizon(i.hz);if(h)i.z=h;delete i.hz}})};
 const plists=[S.projects,R.get(PROJECTS)?.p.projects||[],B.get(PROJECTS)?.projects||[]].map(l=>[...l]),pnew=[];
 const project=t=>finder(t,plists,pnew);
 const rt=R.get(THOUGHTS)?.p,bt=B.get(THOUGHTS);
 giveIds(rt?.list,bt?.list,S.inbox);
 for(const v of[...rt?.list||[],...bt?.list||[]]){name(v);if(v.pj){const p=project(v.pj);if(p)v.p=p;delete v.pj}}
 const stems={};for(const{p}of R.values())if(p.id)stems[p.base.toLowerCase()]=p.id;
 for(const p of[...[...R.values()].map(e=>e.p),...copies.map(e=>e.p),...B.values(),...L.values()])if(p.cells){
  if(p.pj)p.p=project(p.pj);
  for(const k in p.cells){name(p.cells[k])}
  if(!p.parentId&&p.parentName)p.parentId=stems[p.parentName.toLowerCase()]||'';
 }

 let changed=false;
 // Settings
 const rs=R.get(SETTINGS)?.p,bs=B.get(SETTINGS);
 if(rs&&!(bs&&base[SETTINGS].text===R.get(SETTINGS).text)){
  changed=true;
  const pick=(l,r,b)=>bs?three(l,r,b)??l:r;
  for(const k of['palette','shape','size','look','linkDefault','readFirst'])S.prefs[k]=pick(S.prefs[k],rs.prefs[k],bs?.prefs[k]);
  for(const k of['g','p','a'])S.prefs.terms[k]=pick(S.prefs.terms[k],rs.prefs.terms[k],bs?.prefs.terms[k]);
  if(!bs&&JSON.stringify(S.horizons)===JSON.stringify(defaults().horizons))S.horizons=rs.horizons;
  else S.horizons=mergeNamed(S.horizons,rs.horizons,bs?.horizons);
 }
 // Projects. The file is only there while there are some, so a missing one can mean the last was deleted.
 const rp=R.get(PROJECTS)?.p,bp=B.get(PROJECTS);
 if((rp||bp)&&!(rp&&bp&&base[PROJECTS].text===R.get(PROJECTS).text)){changed=true;S.projects=mergeNamed(S.projects,rp?.projects||[],bp?.projects)}
 // Loose items
 if(rt&&!(bt&&base[THOUGHTS].text===R.get(THOUGHTS).text)){
  changed=true;
  // New ones from here first, then the remote list in its own order, so every device agrees.
  const by=l=>new Map((l||[]).map(v=>[v.id,v])),lm=by(S.inbox),bm=by(bt?.list),rm=by(rt.list),as=(a,b)=>eq(a,b)&&(a?.p||'')===(b?.p||'');
  S.inbox=[...[...lm.values()].filter(v=>!rm.has(v.id)&&!(bm.has(v.id)&&as(v,bm.get(v.id)))),
   ...[...rm.values()].map(r=>{const l=lm.get(r.id),b=bm.get(r.id);if(!l)return b&&as(r,b)?null:r;
    const p=three(l.p||'',r.p||'',b?.p||'')??l.p;return{...mergeCell(l,r,b),id:r.id,p}}).filter(Boolean)];
 }
 // Charts
 const repeats=[],latest=new Map(L);
 const own=(p,k)=>!mirrored(p.link,k);
 const take=(p,b)=>{
  const id=p.id,l=S.charts[id],lp=L.get(id);latest.set(id,p);changed=true;
  const parent=x=>x.parentId&&x.k?{c:x.parentId,k:x.k}:null;
  const next={id,parent:parent(p),link:p.link,fm:p.fm,cells:{},p:!l?p.p:b?three(l.p||'',p.p||'',b.p||'')??l.p:p.p||l.p};
  if(!l||(b&&sameChart(lp,b)))for(const k in p.cells){if(own(p,k))next.cells[k]=p.cells[k]}
  else{
   const keepMine=b?meta(p)===meta(b)||meta(lp)!==meta(b):false;
   if(keepMine){next.parent=l.parent;next.link=l.link}
   if(b&&JSON.stringify(p.fm)===JSON.stringify(b.fm))next.fm=l.fm;
   for(const k of KEYS){const v=own(p,k)?(mirrored(l.link,k)?p.cells[k]:mergeCell(l.cells[k],p.cells[k],b&&own(b,k)?b.cells[k]:undefined)):l.cells[k];if(v&&Object.keys(v).length)next.cells[k]=v}
  }
  S.charts[id]=next;
  for(const k of KEYS)if(!own(p,k))repeats.push([id,k,p.cells[k],b&&!own(b,k)?b.cells[k]:undefined,!!b&&!own(b,k)]);
 };
 for(const key of new Set([...R.keys(),...B.keys()])){
  if(key[0]==='@')continue;
  const r=R.get(key),b=B.get(key),l=L.get(key);
  if(r&&b&&r.text===base[key].text)continue;              // only this side may have changed
  if(r){
   if(!l&&b&&sameChart(r.p,b))continue;                    // deleted here, untouched there
   if(l&&!b&&sameChart(r.p,l))continue;
   take(r.p,b);
  }else if(l&&sameChart(l,b)){delete S.charts[key];changed=true} // deleted there, untouched here
 }
 if(mergeCopies)for(const c of copies)if(c.p.id&&!sameChart(c.p,R.get(c.p.key).p))take(c.p);
 // A chart whose parent has gone keeps the squares it was sharing.
 for(const x of Object.values(S.charts))if(x.parent&&!Object.hasOwn(S.charts,x.parent.c)){
  const p=latest.get(x.id);
  if(p)for(const k of KEYS)if(mirrored(x.link,k)&&p.cells[k])x.cells[k]=p.cells[k];
  x.parent=null;x.link='none';changed=true;
 }
 // Someone edited a shared square in the nested chart's file: pass it up to where it is stored.
 S.projects.push(...pnew.filter(p=>!S.projects.some(x=>x.id===p.id)));
 S.horizons.push(...added.filter(h=>!S.horizons.some(x=>x.id===h.id)));
 setS(normalise(S));
 for(const[id,k,v,was,known]of repeats){
  const x=S.charts[id];if(!x||!mirrored(x.link,k))continue;
  const now=cell(id,k);
  if(known?!eq(v,was)&&eq(now,was):!Object.keys(now).length&&v)put(id,k,v||{});
 }
 const files=toFiles(foreign),writes=[],gone=[];
 for(const[key,f]of files){const r=R.get(key);if(!r||r.text!==f.text||r.name!==f.name)writes.push({key,rid:r?.rid,...f})}
 for(const[key,r]of R)if(!files.has(key))gone.push(r.rid);
 if(mergeCopies)gone.push(...copies.map(c=>c.rid));
 return{changed,writes,gone,kept:new Map([...R].filter(([k])=>files.has(k)))};
}

async function pool(list,n,fn){const q=[...list];await Promise.all(Array.from({length:Math.min(n,q.length)},async()=>{while(q.length)await fn(q.shift())}))}

/* One full sync. rec is the saved record {root,files}; it is updated file by file, so an
   interrupted sync carries on safely next time. onPull runs right after S changes. */
export async function runSync(io,rec,{onPull,save}){
 const{root,files}=await io.list();
 if(rec.root!==root){rec.root=root;rec.files={};rec.stale=[]}
 const known=new Map(Object.values(rec.files).map(f=>[f.rid,f]));
 let remote=files.filter(f=>/\.md$/i.test(f.name)).map(f=>({...f}));
 await pool(remote,5,async f=>{const b=known.get(f.rid);f.text=b&&b.rev===f.rev?b.text:await io.read(f.rid)});
 // Old names left behind by an interrupted sync: the chart already lives in another file.
 const left=remote.filter(f=>{const k=rec.stale?.includes(f.rid)&&parseFile(f.name,f.text)?.key;return k&&rec.files[k]&&rec.files[k].rid!==f.rid});
 for(const f of left)await io.remove(f.rid);
 remote=remote.filter(f=>!left.includes(f));
 // From here to onPull nothing awaits, so no edit can slip in between.
 if(!Object.keys(rec.files).length&&isExample()&&remote.some(f=>parseFile(f.name,f.text)?.id))setS({...S,charts:{},inbox:[],projects:[]});
 const plan=reconcile(remote,rec.files,{mergeCopies:io.mergeCopies});
 onPull(plan.changed);
 const next={};
 for(const[key,r]of plan.kept)next[key]={rid:r.rid,rev:r.rev,name:r.name,text:r.text};
 const stale=[...plan.gone];
 rec.files=next;
 rec.stale=[...stale,...(io.norm?plan.writes.filter(w=>w.rid&&w.rid!==w.name).map(w=>w.rid):[])];
 // Until each write lands, its base stays at what the remote holds now.
 // On disk a renamed chart's old file may be replaced by another chart first. Forgetting its base means
 // an interruption there looks like a new chart to save, never like one that was deleted.
 if(io.norm)for(const w of plan.writes)if(w.rid&&w.rid!==w.name)delete rec.files[w.key];
 save();
 await pool(plan.writes,io.writers||1,async w=>{
  const done=await io.write(w.rid,w.name,w.text);
  if(w.rid&&w.rid!==done.rid)stale.push(w.rid);
  rec.files[w.key]={rid:done.rid,rev:done.rev,name:w.name,text:w.text};
  save();
 });
 const norm=io.norm||(x=>x),live=new Set(Object.values(rec.files).map(f=>norm(f.rid)));
 for(const rid of stale)if(!live.has(norm(rid)))await io.remove(rid);
 rec.stale=[];rec.last=Date.now();save();
 return plan;
}
