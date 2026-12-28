// Just enough ZIP to download all charts as Markdown files and read such a download back.
const crcOf=b=>{let c=-1;for(const x of b){c^=x;for(let k=0;k<8;k++)c=c>>>1^(c&1?0xEDB88320:0)}return~c>>>0};
export function zip(list){
 const files=[...list];
 const enc=new TextEncoder(),parts=[],dir=[];let at=0;
 const d=new Date(),time=d.getHours()<<11|d.getMinutes()<<5|d.getSeconds()>>1,date=d.getFullYear()-1980<<9|d.getMonth()+1<<5|d.getDate();
 for(const{name,text}of files){
  const n=enc.encode(name),b=enc.encode(text),h=new DataView(new ArrayBuffer(26));
  [20,0x800,0,time,date].forEach((v,i)=>h.setUint16(i*2,v,true));
  h.setUint32(10,crcOf(b),true);h.setUint32(14,b.length,true);h.setUint32(18,b.length,true);h.setUint16(22,n.length,true);
  const c=new DataView(new ArrayBuffer(14));c.setUint32(10,at,true);
  dir.push(new Uint8Array([0x50,0x4b,1,2,20,0]),new Uint8Array(h.buffer),c,n);
  parts.push(new Uint8Array([0x50,0x4b,3,4]),new Uint8Array(h.buffer),n,b);at+=30+n.length+b.length;
 }
 const size=dir.reduce((s,p)=>s+p.byteLength,0),e=new DataView(new ArrayBuffer(22));
 e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,size,true);e.setUint32(16,at,true);
 return new Blob([...parts,...dir,e],{type:'application/zip'});
}
export async function unzip(blob){
 const v=new DataView(await blob.arrayBuffer()),dec=new TextDecoder(),out=[];
 let e=v.byteLength-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;
 if(e<0)throw Error('Not a ZIP file');
 let p=v.getUint32(e+16,true);
 for(let i=v.getUint16(e+10,true);i--;){
  const how=v.getUint16(p+10,true),size=v.getUint32(p+20,true),n=v.getUint16(p+28,true),at=v.getUint32(p+42,true);
  const name=dec.decode(new Uint8Array(v.buffer,p+46,n)),from=at+30+v.getUint16(at+26,true)+v.getUint16(at+28,true),b=new Blob([new Uint8Array(v.buffer,from,size)]);
  if(/\.md$/i.test(name)&&!name.startsWith('__MACOSX'))out.push({name:name.split('/').pop(),text:await(how===8?new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))):b).text()});
  p+=46+n+v.getUint16(p+30,true)+v.getUint16(p+32,true);
 }
 return out;
}
