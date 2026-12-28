// Charts as Markdown: one file per chart, plus "Settings.md", "Loose thoughts.md" and, once there are any, "Projects.md".
// docs/markdown-format.md describes the format. Text the reader doesn't recognise becomes notes, never lost.
import {S,FEELINGS,EIGHT,HEX,ID,KEY,LINK,addr,cell,same,nameOf,chartsAt,all,str,filled,tidyGroups,holds} from './model.js';

export const SETTINGS='@settings',THOUGHTS='@thoughts',PROJECTS='@projects';
const EMPTY='(empty)';
// Written as {feeling: reaching}. Files from before feelings had {stage: taking shape} instead.
const OLD=['','just an idea','taking shape','part of my life'];
const feeling=n=>n?` {feeling: ${FEELINGS[n].toLowerCase()}}`:'';
const feelingOf=g=>{const m=/^(?:feeling|stage):\s*(.*?)\s*$/i.exec(g);if(!m)return 0;const t=m[1].toLowerCase();return Math.max(0,FEELINGS.findIndex((x,i)=>i&&(x.toLowerCase()===t||OLD[i]===t)))};

/* ---------- Text ---------- */
const enc=t=>{const x=t.trim();if(!x)return EMPTY;if(x===EMPTY)return'\\'+EMPTY;
 return x.replace(/[\\{}]/g,'\\$&').replace(/<(?=br>)/gi,'\\<').replace(/\[\[/g,'\\[\\[').replace(/\s*\r?\n\s*/g,'<br>')};
const dec=t=>{const x=t.trim();return x===EMPTY?'':x.replace(/\\([\\{}<[\]()])|<br>/gi,(m,c)=>c||'\n')};
export const hash=s=>{let h=5381;for(const c of s)h=(h*33^c.codePointAt())>>>0;return h.toString(36)};
const lc=s=>s.trim().toLowerCase();

/* A horizon is written by name, or by id when the name is blank, repeated or looks like something else. */
export const horizonToken=(h,list=S.horizons)=>{const n=h.name.trim();
 return n&&!n.startsWith('#')&&!/^(id|stage|feeling|project):/i.test(n)&&list.filter(x=>lc(x.name)===lc(n)).length===1?n:'id:'+h.id};

/* ---------- File names ---------- */
function stem(t){
 let x=t.replace(/[\\/:*?"<>|#^[\]{}\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim().slice(0,80).replace(/^\.+|[. ]+$/g,'').trim();
 if(!x)x='Untitled chart';
 return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(x)?x+' chart':x;
}
export function fileNames(foreign=new Set()){
 const used=new Set(['settings.md','loose thoughts.md',...(S.projects.length?['projects.md']:[]),...foreign]),out={};
 for(const id of Object.keys(S.charts).sort()){
  const b=stem(nameOf(id));let n=b;
  for(let i=2;used.has((n+'.md').toLowerCase());i++)n=b+' '+i;
  used.add((n+'.md').toLowerCase());out[id]=n;
 }
 return out;
}

/* ---------- Writing ---------- */
const notes=(n,pad)=>n?n.replace(/\r\n?/g,'\n').split('\n').map(l=>pad+'> '+l):[];
const itemHorizon=i=>{const h=S.horizons.find(h=>h.id===i.z);return h?` {horizon: ${horizonToken(h)}}`:''};
/* A square's links, lists and paths, and those of the items in them. The + keeps them apart from the squares, which use -. */
const extras=(v,pad,names)=>[...(v.u||[]).map(u=>pad+'+ Link: '+u),...[...tidyGroups(v.l).map(p=>['List',p.s,p.t,p.f,p]),...tidyGroups(v.w,true).map(p=>['Path',p.s,p.t,p.f,p])].flatMap(([name,list,called,f,p])=>holds(p)?[pad+'+ '+name+(called||f||shows(p)?': '+(called?enc(called):''):'').trimEnd()+feeling(f)+shows(p),...list.flatMap((i,n)=>[
 `${pad}  ${name==='Path'?n+1+'.':'-'} ${enc(i.t||'')}${itemHorizon(i)}${feeling(i.s)}${i.c?` {${i.c}}`:''}${i.h?' {here}':''}${i.x?` {chart: ${i.x}}${names[i.x]?` -> [[${names[i.x]}]]`:''}`:''}`,...notes(i.n,pad+'    '),...extras(i,pad+'    ',names)])]:[])];
const RULES={'*l':'{always: lists}','*w':'{always: paths}'};
/* How a list is known to others, and which others it shows. */
const shows=p=>[p.id&&`{id: ${p.id}}`,p.r&&`{shows: ${p.r.join(', ')}}`,...(p.a||[]).map(r=>RULES[r]||`{always named: ${r.slice(1)}}`),p.d&&`{with sublists: ${p.d.join(', ')}}`,p.e&&`{except: ${p.e.join(', ')}}`].filter(Boolean).map(x=>' '+x).join('');
const projectOf=x=>{const p=S.projects.find(p=>p.id===x.p);return p&&horizonToken(p,S.projects)};
function chartText(id,names){
 const x=S.charts[id];
 const line=k=>{const v=cell(id,k),h=S.horizons.find(h=>h.id===v.h),kids=chartsAt(id,k).filter(c=>c.id!==id).sort((a,b)=>a.id<b.id?-1:1); // same order on every device
  return enc(v.t||'')+(h?` {${horizonToken(h)}}`:'')+feeling(v.s)+(v.c?` {${v.c.toLowerCase()}}`:'')+(kids.length?' ->'+kids.map(c=>` [[${names[c.id]}]]`).join(''):'')};
 const live=k=>Object.keys(cell(id,k)).length>0||chartsAt(id,k).some(c=>c.id!==id);
 const under=(k,pad)=>{const v=cell(id,k);return[...notes(v.n,pad),...extras(v,pad,names)]};
 const last=f=>EIGHT.findLast(f)??-1;
 const o=['---','harada: chart','id: '+id];
 if(x.parent)o.push(`parent: "[[${names[x.parent.c]}]]"`,'parent-id: '+x.parent.c,'square: '+x.parent.k,'link: '+{none:'separate',goal:'centre',block:'3x3'}[x.link]);
 if(projectOf(x))o.push(`project: "${projectOf(x)}"`);
 o.push(...(x.fm||[]),'---','','# '+line('g'),...under('g',''));
 const lp=last(i=>live('p'+i)||EIGHT.some(j=>live('a'+i+j)));
 for(let i=0;i<=lp;i++){
  o.push('','## '+line('p'+i),...under('p'+i,''));
  const la=last(j=>live('a'+i+j));
  if(la>=0)o.push('');
  for(let j=0;j<=la;j++)o.push('- '+line('a'+i+j),...under('a'+i+j,'  '));
 }
 return o.join('\n')+'\n';
}
const PREF={palette:'palette',shape:'squares',size:'text-size',look:'appearance'};
function settingsText(){const p=S.prefs;
 return['---','harada: settings',...Object.entries(PREF).map(([k,n])=>`${n}: ${p[k]}`),'link-by-default: '+(p.linkDefault?'yes':'no'),'open-for-reading: '+(p.readFirst?'yes':'no'),'word-centre: '+enc(p.terms.g),'word-pillar: '+enc(p.terms.p),'word-square: '+enc(p.terms.a),'---','','# Settings','','## Horizons','',
  ...S.horizons.map(h=>`- ${enc(h.name)} {id:${h.id}} {${h.color.toLowerCase()}}`)].join('\n')+'\n'}
const thoughtsText=names=>['---','harada: thoughts','---','','# Loose thoughts','',...S.inbox.filter(filled).flatMap(v=>{const h=S.horizons.find(h=>h.id===v.h),p=projectOf(v);
 return[`- ${enc(v.t||'')}${h?` {${horizonToken(h)}}`:''}${p?` {project: ${p}}`:''}${feeling(v.s)}${v.c?` {${v.c.toLowerCase()}}`:''} {id:${v.id}}`,...notes(v.n,'  '),...extras(v,'  ',names)]})].join('\n')+'\n';
const projectsText=()=>['---','harada: projects','---','','# Projects','',...S.projects.map(p=>`- ${enc(p.name)} {id:${p.id}} {${p.color.toLowerCase()}}`)].join('\n')+'\n';

/* Every file for the current state: Map of key -> {name,text}. */
export function toFiles(foreign){
 const names=fileNames(foreign),m=new Map([[SETTINGS,{name:'Settings.md',text:settingsText()}],[THOUGHTS,{name:'Loose thoughts.md',text:thoughtsText(names)}]]);
 if(S.projects.length)m.set(PROJECTS,{name:'Projects.md',text:projectsText()});
 for(const x of all())m.set(x.id,{name:names[x.id]+'.md',text:chartText(x.id,names)});
 return m;
}

/* ---------- Reading ---------- */
function front(text){
 const L=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n'),end=L[0]?.trim()==='---'?L.findIndex((l,i)=>i&&l.trim()==='---'):-1;
 if(end<0)return null;
 const map={},order=[];
 for(const l of L.slice(1,end)){
  const m=/^([\w-]+):(.*)$/.exec(l);
  if(m){order.push({key:m[1].toLowerCase(),lines:[l]});map[m[1].toLowerCase()]=m[2].trim().replace(/^(["'])(.*)\1$/,'$2')}
  else if(order.length)order.at(-1).lines.push(l);else order.push({key:'',lines:[l]});
 }
 return{map,order,body:L.slice(end+1)};
}
/* Horizons and projects are both lists of names with a colour. */
const named=body=>body.filter(l=>/^[-*] /.test(l)).map(l=>{let r=l.slice(2),id='';
 r=r.replace(/\s\{id:([a-z0-9]+)\}/i,(m,i)=>(id=i,''));const v=item(r);
 return{id:ID.test(id)?id:'n'+hash(lc(v.t||'')),name:v.t||'',color:v.c||'#7a7484'}});
/* "Text {Horizon} {#colour} -> [[Chart]]". Only loose items name a project. */
function item(raw,loose){
 let t=raw.trim().replace(/\s*->(\s*\[\[[^\]]*\]\])+\s*$/,'');const v={};
 for(let m;m=/(?:^|\s)\{([^{}\\]+)\}\s*$/.exec(t);){
  const g=m[1].trim();
  const s=feelingOf(g),pj=loose&&/^project:\s*(.+)$/i.exec(g);
  if(pj&&!v.pj)v.pj=pj[1];else if(s>0&&!v.s)v.s=s;else if(s)break;
  else if(HEX.test(g)&&!v.c)v.c=g.toLowerCase();else if(!HEX.test(g)&&!v.hz)v.hz=g;else break;
  t=t.slice(0,m.index);
 }
 const x=dec(t);if(x)v.t=x.slice(0,400);
 return v;
}
/* "Text {feeling: x} {here} {chart: id} -> [[Chart]]" in a list or path. Anything else in braces is just text. */
function row(raw,path){
 const i={};let t=raw.replace(/(?:^|\s)\{chart:\s*([a-z0-9]{1,40})\}(?:\s*->\s*\[\[[^\]]*\]\])?\s*$/i,(m,x)=>(i.x=x,''));
 for(let m;m=/(?:^|\s)\{([^{}\\]+)\}\s*$/.exec(t);t=t.slice(0,m.index)){const f=feelingOf(m[1].trim());
  const g=m[1].trim(),hz=/^horizon:\s*(.+)$/i.exec(g);
  if(path&&!i.h&&/^here$/i.test(g))i.h=1;else if(hz&&!i.hz)i.hz=hz[1];else if(HEX.test(g)&&!i.c)i.c=g.toLowerCase();else if(f>0&&!i.s)i.s=f;else break}
 return{t:dec(t),...i};
}
/* Lists and paths under a line, with the notes and further lists of their items. st.on holds the ones being read, outermost first:
   a line belongs to the innermost one it is indented beyond. get() gives the square. Returns whether the line was one of them. */
const SHOWN={shows:'r','with sublists':'d',except:'e'};
function nested(l,st,get){let m;const on=st.on??=[],ind=/^\s*/.exec(l)[0].length;
 if(!l.trim())return false;
 while(on.length&&on.at(-1).in>=ind)on.pop();
 if((m=/^\s*\+ link:\s*(\S+)\s*$/i.exec(l))&&LINK.test(m[1])){const v=on.at(-1)?.list.at(-1)||get();(v.u??=[]).push(m[1]);return true}
 if(m=/^\s*\+ (?:(list)|path)(?::\s*(.*))?\s*$/i.exec(l)){const v=on.at(-1)?.list.at(-1)||get(),p={t:m[2]||'',s:[]};
  for(let q;q=/(?:^|\s)\{([^{}\\]+)\}\s*$/.exec(p.t);p.t=p.t.slice(0,q.index)){const g=q[1].trim(),id=/^id:\s*([a-z0-9]{1,40})$/i.exec(g),r=/^(shows|with sublists|except):\s*([a-z0-9, ]+)$/i.exec(g),a=/^always(?:: (lists|paths)| named:\s*(.+))$/i.exec(g),f=feelingOf(g);
   if(id&&!p.id)p.id=id[1];else if(r&&!p[SHOWN[r[1].toLowerCase()]])p[SHOWN[r[1].toLowerCase()]]=r[2].split(/[, ]+/).filter(Boolean);else if(a)(p.a??=[]).push(a[1]?a[1][0].toLowerCase()==='l'?'*l':'*w':'='+a[2]);else if(f&&!p.f)p.f=f;else break}
  p.t=dec(p.t);(m[1]?v.l??=[]:v.w??=[]).push(p);on.push({list:p.s,path:!m[1],in:ind});return true}
 const sub=on.at(-1);if(!sub)return false;
 if(m=/^\s+(?:[-*]|\d+[.)])\s+(.*)$/.exec(l)){sub.list.push(row(m[1],sub.path));return true}
 const i=sub.list.at(-1);
 if(i&&(m=/^\s*> ?(.*)$/.exec(l))){i.n=i.n===undefined?m[1]:i.n+'\n'+m[1];return true}
 st.on=[];return false;
}
const addNote=(v,l)=>{v.n=v.n===undefined?l:v.n+'\n'+l};
function finish(v){
 if(v.n!==undefined){v.n=v.n.slice(0,20000);if(!v.n.trim())delete v.n}
 if(v.l){v.l=tidyGroups(v.l);if(!v.l.length)delete v.l}
 if(v.w){v.w=tidyGroups(v.w,true);if(!v.w.length)delete v.w}
 return v;
}
/* Loose items have an id of their own, so that one can be renamed here and added to there. Older files had only text. */
function looseItems(body){
 const list=[],st={};
 for(const l of body){let m;const v=list.at(-1);
  if(v&&nested(l,st,()=>v))continue;
  if(m=/^[-*]\s+(.*)$/.exec(l)){let id='';const r=m[1].replace(/\s*\{id:([a-z0-9]+)\}\s*$/i,(x,i)=>(id=i,''));list.push({...item(r,true),...(ID.test(id)?{id}:{})})}
  else if(v&&(m=/^\s*> ?(.*)$/.exec(l)))addNote(v,m[1]);
  else if(v&&l.trim())addNote(v,l.trim());
 }
 return list.map(finish).filter(filled);
}
const KNOWN=['harada','id','parent','parent-id','square','link'];
/* Returns null for files that aren't ours, such as other notes in the same folder. */
export function parseFile(name,text){
 const f=front(text);if(!f)return null;
 const{map,order,body}=f,kind=map.harada;
 if(kind==='settings'){
  const prefs={linkDefault:map['link-by-default']!=='no',readFirst:map['open-for-reading']!=='no',terms:{g:dec(map['word-centre']||''),p:dec(map['word-pillar']||''),a:dec(map['word-square']||'')}};
  for(const k in PREF)prefs[k]=map[PREF[k]];
  const horizons=named(body);
  return{key:SETTINGS,prefs,horizons};
 }
 if(kind==='thoughts')return{key:THOUGHTS,list:looseItems(body)};
 if(kind==='projects')return{key:PROJECTS,projects:named(body)};
 if(kind!=='chart')return null;
 const cells={};let at='g',seen=false,p=-1,a=-1;const st={};
 const note=l=>addNote(cells[at]??={},l);
 for(const l of body){let m;
  if(nested(l,st,()=>cells[at]??={}))continue;
  if(!seen&&(m=/^#\s+(.*)$/.exec(l))){seen=true;at='g';cells.g={...cells.g,...item(m[1])}}
  else if(p<7&&(m=/^##\s+(.*)$/.exec(l))){at='p'+ ++p;a=-1;cells[at]=item(m[1])}
  else if(p>=0&&a<7&&(m=/^[-*]\s+(.*)$/.exec(l))){at='a'+p+ ++a;cells[at]=item(m[1])}
  else if(m=/^\s*> ?(.*)$/.exec(l))note(m[1]);
  else if(l.trim()){if(p>=0&&/^[-*]\s/.test(l))at='p'+p;note(l.trim())}
 }
 for(const k in cells)if(!Object.keys(finish(cells[k])).length)delete cells[k];
 const base=name.replace(/\.md$/i,''),id=ID.test(map.id||'')?map.id:'f'+hash(lc(base));
 const pid=ID.test(map['parent-id']||'')?map['parent-id']:'',pname=/\[\[([^\]|]+)/.exec(map.parent||'')?.[1]||'';
 const k=KEY.test(map.square||'')&&map.square!=='g'?map.square:'';
 const top=!map.parent&&!map['parent-id'];
 return{key:id,id,base,cells,pj:top&&map.project||'',fm:order.filter(o=>!KNOWN.includes(o.key)&&!(top&&o.key==='project'&&map.project)).flatMap(o=>o.lines),
  parentId:pid,parentName:pname,k,link:k&&(pid||pname)?{centre:'goal','3x3':k[0]==='p'?'block':'goal'}[map.link]||'none':'none'};
}
/* Squares a chart file repeats from its parent because of the link. */
export const mirrored=(link,k)=>link!=='none'&&(k==='g'||link==='block'&&k[0]==='p');
