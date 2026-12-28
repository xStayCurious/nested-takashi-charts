// A folder on this computer as the home for the Markdown files (Chrome, Edge and other Chromium browsers).
export const available='showDirectoryPicker'in self;
let dir,root,names=new Map(); // names: lower case -> exact, as some disks ignore capitals
const db=(mode,fn)=>new Promise((ok,no)=>{const o=indexedDB.open('harada',1);o.onupgradeneeded=()=>o.result.createObjectStore('kv');o.onerror=()=>no(o.error);
 o.onsuccess=()=>{const t=o.result.transaction('kv',mode),r=fn(t.objectStore('kv'));t.oncomplete=()=>{o.result.close();ok(r.result)};t.onerror=()=>{o.result.close();no(t.error)}}});
export async function restore(){const v=await db('readonly',s=>s.get('folder')).catch(()=>null);if(v){dir=v.dir;root=v.root}return!!v}
export const ready=async()=>!!dir&&await dir.queryPermission({mode:'readwrite'})==='granted';
export const allow=async()=>!!dir&&await dir.requestPermission({mode:'readwrite'})==='granted';
export async function pick(){
 const d=await showDirectoryPicker({id:'harada',mode:'readwrite'});
 if(!dir||!await d.isSameEntry(dir))root=crypto.randomUUID();
 dir=d;await db('readwrite',s=>s.put({dir,root},'folder'));
}
export const label=()=>dir?.name||'';
export const forget=()=>{dir=root=undefined;return db('readwrite',s=>s.delete('folder')).catch(()=>{})};
const rev=f=>f.lastModified+'-'+f.size;
export const io={mergeCopies:false,norm:x=>x.toLowerCase(),
 async list(){const files=[];names=new Map();for await(const[name,h]of dir)if(h.kind==='file'&&/\.md$/i.test(name)){names.set(name.toLowerCase(),name);files.push({rid:name,name,rev:rev(await h.getFile())})}
  return{root,files:files.sort((a,b)=>a.name<b.name?-1:1)}},
 async read(name){return(await(await dir.getFileHandle(name)).getFile()).text()},
 async write(old,name,text){
  const was=names.get(name.toLowerCase());if(was&&was!==name)await this.remove(was);
  names.set(name.toLowerCase(),name);
  const h=await dir.getFileHandle(name,{create:true}),w=await h.createWritable();await w.write(text);await w.close();
  return{rid:name,rev:rev(await h.getFile())}},
 async remove(name){try{await dir.removeEntry(name)}catch(e){if(e.name!=='NotFoundError')throw e}}
};
