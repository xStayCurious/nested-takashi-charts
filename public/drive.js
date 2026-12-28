// Google Drive as a folder of Markdown files. The browser talks to Google directly; no server is involved.
// The drive.file permission only covers files this app created.
import {GOOGLE_CLIENT_ID} from './config.js';

const SCOPE='https://www.googleapis.com/auth/drive.file',API='https://www.googleapis.com/',TOKEN='harada.google';
const FOLDER='Harada charts',MIME='application/vnd.google-apps.folder';
export const available=!!GOOGLE_CLIENT_ID;
export class NeedsSignIn extends Error{}

let loading;
export const prepare=()=>loading??=new Promise((ok,no)=>{
 const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';
 s.onload=ok;s.onerror=()=>{loading=undefined;s.remove();no(Error('Google sign-in could not load. Check your connection or ad blocker.'))};
 document.head.append(s)});

// The pass lasts about an hour and is kept for this tab only.
const token=()=>{try{const t=JSON.parse(sessionStorage.getItem(TOKEN));return t&&t.until>Date.now()?t.value:null}catch{return null}};
export const signedIn=()=>!!token();
export const forget=()=>{try{sessionStorage.removeItem(TOKEN)}catch{}};
export async function signIn(email){
 await prepare();
 return new Promise((ok,no)=>{
  google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:SCOPE,prompt:email?'':'select_account',login_hint:email||undefined,
   callback:r=>{
    if(r.error)return no(Error(r.error==='access_denied'?'Google Drive access was not allowed.':'Google sign-in failed: '+r.error));
    if(!google.accounts.oauth2.hasGrantedAllScopes(r,SCOPE))return no(Error('Tick the Google Drive box when signing in so charts can be saved there.'));
    sessionStorage.setItem(TOKEN,JSON.stringify({value:r.access_token,until:Date.now()+(r.expires_in-60)*1000}));ok()},
   error_callback:e=>no(Error(e.type==='popup_failed_to_open'?'The Google window was blocked. Allow pop-ups for this site and try again.':'The Google window was closed before finishing.'))
  }).requestAccessToken()});
}
async function call(path,opt={},tries=4){
 const t=token();if(!t)throw new NeedsSignIn('Sign in to Google again');
 const r=await fetch(API+path,{...opt,headers:{...opt.headers,Authorization:'Bearer '+t}});
 if(r.ok)return r;
 if(r.status===401){forget();throw new NeedsSignIn('Sign in to Google again')}
 const body=await r.text();
 if(tries>1&&(r.status===429||r.status>=500||r.status===403&&/rateLimit/i.test(body))){await new Promise(f=>setTimeout(f,(5-tries)*1000+Math.random()*500));return call(path,opt,tries-1)}
 const e=Error(/storageQuota/i.test(body)?'Your Google Drive is full.':`Google Drive answered with an error (${r.status}).`);e.status=r.status;throw e;
}
const json=async(...a)=>(await call(...a)).json();
const post=(path,method,body)=>json(path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
export const account=async()=>(await json('drive/v3/about?fields=user(emailAddress)')).user.emailAddress;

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
export const folderLink=()=>folder&&'https://drive.google.com/drive/folders/'+folder;
