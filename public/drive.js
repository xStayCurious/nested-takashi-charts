// Google Drive as a folder of Markdown files. The browser talks to Google directly; no server is involved.
// The drive.file permission only covers files this app created and a folder the person chooses.
import {GOOGLE_CLIENT_ID} from './config.js';

const SCOPE='https://www.googleapis.com/auth/drive.file',API='https://www.googleapis.com/',TOKEN='harada.google';
const FOLDER='Netacha',MIME='application/vnd.google-apps.folder';

export class NeedsSignIn extends Error{}
const again=()=>new NeedsSignIn('Sign in to Google again');

/* 'server': the Worker keeps people signed in. 'popup': plain file hosting, about an hour at a time. */
export let mode=null;
let checking;
export const prepare=()=>checking??=(async()=>{
 const r=await fetch('api/google',{cache:'no-store'});
 const ready=r.ok&&/json/.test(r.headers.get('Content-Type')||'')&&(await r.json()).ready;
 mode=ready?'server':GOOGLE_CLIENT_ID?'popup':null;
 if(mode==='popup')await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';
  s.onload=ok;s.onerror=()=>{s.remove();no(Error('Google sign-in could not load. Check your connection or ad blocker.'))};document.head.append(s)});
})().catch(e=>{checking=undefined;throw e});

/* The pass lasts about an hour, is kept for this tab only, and is tied to one account so that
   switching accounts in another tab can never mix two people's charts. */
let owner='';
const stored=()=>{try{const t=JSON.parse(sessionStorage.getItem(TOKEN));return t&&t.until>Date.now()?t:null}catch{return null}};
const who=u=>({account:u.emailAddress,name:u.displayName||'',photo:/^https:\/\/[\w.-]+\.googleusercontent\.com\//.test(u.photoLink)?u.photoLink:''});
async function keep(value,seconds){
 const r=await fetch(API+'drive/v3/about?fields=user(emailAddress,displayName,photoLink)',{headers:{Authorization:'Bearer '+value}});
 if(!r.ok)throw Error(isOff(await r.text())?OFF:`Google Drive answered with an error (${r.status}).`);
 const t={value,until:Date.now()+(seconds-120)*1000,...who((await r.json()).user)};
 sessionStorage.setItem(TOKEN,JSON.stringify(t));return t;
}
const drop=()=>{try{sessionStorage.removeItem(TOKEN)}catch{}};
let renewing;
const renew=()=>renewing??=(async()=>{
 await prepare();
 if(mode!=='server')throw again();
 const r=await fetch('api/google/token',{method:'POST'});
 if(r.status===401)throw again();
 if(!r.ok)throw Error('Google could not be reached. Trying again soon.');
 const t=await r.json();return keep(t.access_token,t.expires_in);
})().finally(()=>{renewing=undefined});
async function token(){
 let t=stored();
 if(!t||owner&&t.account!==owner)t=await renew();
 if(owner&&t.account!==owner)throw again();
 return t.value;
}
/* Check there is a working pass for this account, renewing it quietly if possible. */
export async function use(account){owner=account;await token()}
/* Who has just signed in. */
export async function account(){owner='';if(mode==='server')drop();const t=stored()||await renew();return owner=t.account}
export const person=()=>{const t=stored();return t?.name===undefined?null:t};
export async function forget(){drop();if(mode!=='popup')await fetch('api/google/signout',{method:'POST'}).catch(()=>{})}

/* Resolves once signed in. With the server the page leaves for Google and comes back with ?google=… */
export async function signIn(email,pick){
 await prepare();
 if(!mode)throw Error('Google sign-in is not set up on this site yet.');
 if(mode==='server'){
  const r=await fetch('api/google/start',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({hint:email||'',pick:!!pick})});
  if(!r.ok)throw Error('Google sign-in could not start. Try again.');
  location.assign((await r.json()).url);return new Promise(()=>{});
 }
 return new Promise((ok,no)=>{
  google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:SCOPE,prompt:email?'':'select_account',login_hint:email||undefined,
   callback:r=>{
    if(r.error)return no(Error(PROBLEMS[r.error==='access_denied'?'denied':'failed']));
    if(!google.accounts.oauth2.hasGrantedAllScopes(r,SCOPE))return no(Error(PROBLEMS.scope));
    keep(r.access_token,r.expires_in).then(ok,no)},
   error_callback:e=>no(Error(e.type==='popup_failed_to_open'?'The Google window was blocked. Allow pop-ups for this site and try again.':'The Google window was closed before finishing.'))
  }).requestAccessToken()});
}
export const PROBLEMS={denied:'Google Drive access was not allowed.',scope:'Tick the Google Drive box when signing in so charts can be saved there.',expired:'That sign-in took too long. Try again.',failed:'Google sign-in failed. Try again.',
 secret:'Google did not accept the client secret saved in Cloudflare. Copy it from Google again.',unreachable:'Google could not be reached. Try again in a minute.',nokey:'Google did not give lasting access. Remove this app in your Google Account, then connect again.'};
const OFF='The Google Drive API is not switched on for this app yet. Its owner can enable it in Google Cloud.';
const isOff=body=>/accessNotConfigured|SERVICE_DISABLED/.test(body);
async function call(path,opt={},tries=4){
 const t=await token();
 const r=await fetch(API+path,{...opt,headers:{...opt.headers,Authorization:'Bearer '+t}});
 if(r.ok)return r;
 if(r.status===401){drop();if(tries>3)return call(path,opt,3);throw again()} // one quiet renewal, then ask
 const body=await r.text();
 if(tries>1&&(r.status===429||r.status>=500||r.status===403&&/rateLimit/i.test(body))){await new Promise(f=>setTimeout(f,(5-tries)*1000+Math.random()*500));return call(path,opt,tries-1)}
 const e=Error(/storageQuota/i.test(body)?'Your Google Drive is full.':isOff(body)?OFF:`Google Drive answered with an error (${r.status}).`);e.status=r.status;throw e;
}
const json=async(...a)=>(await call(...a)).json();
const post=(path,method,body)=>json(path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});

let folder;
async function files(q,fields){
 const out=[];let page='';
 do{const r=await json('drive/v3/files?'+new URLSearchParams({q,fields:`nextPageToken,files(${fields})`,pageSize:'1000',orderBy:'createdTime',spaces:'drive',...(page&&{pageToken:page})}));out.push(...r.files);page=r.nextPageToken}while(page);
 return out;
}
const REV='id,name,md5Checksum';
export const io={mergeCopies:true,writers:4,
 async list(){
  // Found by a hidden label, so people can rename or move the folder.
  const f=await files(`mimeType='${MIME}' and trashed=false and appProperties has {key='harada' and value='folder'}`,'id');
  folder=f[0]?.id||(await post('drive/v3/files?fields=id','POST',{name:FOLDER,mimeType:MIME,appProperties:{harada:'folder'}})).id;
  return{root:folder,files:(await files(`'${folder}' in parents and trashed=false and mimeType!='${MIME}'`,REV)).map(f=>({rid:f.id,name:f.name,rev:f.md5Checksum}))};
 },
 async read(id){return(await call(`drive/v3/files/${id}?alt=media`)).text()},
 async write(id,name,text){
  const b='harada'+crypto.randomUUID(),meta=id?{name}:{name,parents:[folder],mimeType:'text/markdown'};
  const r=await json(`upload/drive/v3/files${id?'/'+id:''}?uploadType=multipart&fields=${REV}`,{method:id?'PATCH':'POST',headers:{'Content-Type':'multipart/related; boundary='+b},
   body:`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: text/markdown; charset=UTF-8\r\n\r\n${text}\r\n--${b}--`});
  return{rid:r.id,rev:r.md5Checksum};
 },
 async remove(id){try{await post(`drive/v3/files/${id}?fields=id`,'PATCH',{trashed:true})}catch(e){if(e.status!==404)throw e}} // to the Drive bin, so it can be recovered
};
/* Put the Netacha folder inside another one. Drive itself remembers this, so every device agrees. */
export async function moveTo(id){
 if(!folder)await io.list();
 if(id===folder)throw Error('That is the Netacha folder itself. Choose the folder it should go inside.');
 if(id!=='root'){const t=await json(`drive/v3/files/${id}?fields=mimeType,capabilities(canAddChildren)`);
  if(t.mimeType!==MIME)throw Error('That is a file. Choose a folder instead.');
  if(t.capabilities?.canAddChildren===false)throw Error('You can’t add files to that folder. Choose another one.')}
 const{parents=[]}=await json(`drive/v3/files/${folder}?fields=parents`);
 if(!parents.includes(id))await post(`drive/v3/files/${folder}?`+new URLSearchParams({addParents:id,removeParents:parents.join(','),fields:'id'}),'PATCH',{});
}
/* Name of the folder ours sits in. Empty for My Drive, or a place the app was never shown. */
export async function home(){
 if(!folder)await io.list();
 const p=(await json(`drive/v3/files/${folder}?fields=parents`)).parents?.[0];
 try{return p?(await json(`drive/v3/files/${p}?fields=name`)).name:''}catch(e){if(e.status===404||e.status===403)return'';throw e}
}
export const folderLink=()=>folder&&'https://drive.google.com/drive/folders/'+folder;
