// Keeps people signed in to Google Drive. It stores nothing: Google's long-lived key goes into an encrypted,
// HttpOnly cookie in the person's own browser, and is swapped here for passes that last about an hour.
// Charts never come through this code; the browser sends them straight to Google.
const SCOPE='https://www.googleapis.com/auth/drive.file';
const SESSION='__Host-netacha',LOGIN='__Host-netacha-login',MONTHS6=180*86400;
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt());
const random=()=>b64(crypto.getRandomValues(new Uint8Array(32)));

// The cookie key comes from the client secret, so there is one secret to manage. Replacing it signs everyone out.
async function key(env){
 const k=await crypto.subtle.importKey('raw',enc.encode(env.GOOGLE_CLIENT_SECRET),'HKDF',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(),info:enc.encode('netacha cookie v1')},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function seal(env,use,value){
 const iv=crypto.getRandomValues(new Uint8Array(12)),c=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(use)},await key(env),enc.encode(JSON.stringify(value)));
 return b64(iv)+'.'+b64(c);
}
async function open(env,use,req){
 const v=(req.headers.get('Cookie')||'').split(/;\s*/).find(c=>c.startsWith(use+'='))?.slice(use.length+1);if(!v)return null;
 try{const[iv,c]=v.split('.').map(unb64);return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:enc.encode(use)},await key(env),c)))}catch{return null}
}
const cookie=(name,value,age,site)=>`${name}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=${site}`;
const SAFE={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const json=(body,status=200,cookies=[])=>{const h=new Headers({...SAFE,'Content-Type':'application/json'});for(const c of cookies)h.append('Set-Cookie',c);return new Response(JSON.stringify(body),{status,headers:h})};
const google=(env,p)=>fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
 body:new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,...p})});

async function handle(req,vars){
 // Trimmed, because pasted values often bring a stray space or line break.
 const env=Object.fromEntries(['GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET'].map(k=>[k,String(vars[k]??'').trim()]));
 const missing=Object.keys(env).filter(k=>!env[k]);
 const url=new URL(req.url),route=req.method+' '+url.pathname,ready=!missing.length,back=url.origin+'/api/google/callback';
 if(route==='GET /api/google')return json(ready?{ready}:{ready,missing}); // names only, never values
 if(!ready)return json({error:'not set up'},404);
 // Only this site's own pages may use the POST routes.
 if(req.method==='POST'&&req.headers.get('Origin')!==url.origin)return json({error:'wrong origin'},403);

 if(route==='POST /api/google/start'){
  const{hint,pick}=await req.json().catch(()=>({})),state=random(),verifier=random();
  const q=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:back,response_type:'code',scope:SCOPE,state,access_type:'offline',
   prompt:typeof hint==='string'&&hint?'consent':'select_account consent',code_challenge_method:'S256',code_challenge:b64(await crypto.subtle.digest('SHA-256',enc.encode(verifier)))});
  if(typeof hint==='string'&&hint)q.set('login_hint',hint.slice(0,320));
  // Google's own page lets the person browse their Drive; only what they choose is shared with the app.
  if(pick){q.set('prompt','consent');q.set('trigger_onepick','true');q.set('allow_folder_selection','true')}
  return json({url:'https://accounts.google.com/o/oauth2/v2/auth?'+q},200,[cookie(LOGIN,await seal(env,LOGIN,{state,verifier,pick:!!pick,until:Date.now()+600000}),600,'Lax')]);
 }
 if(route==='GET /api/google/callback'){
  const done=(r,set=[])=>{const h=new Headers({...SAFE,Location:'/?google='+r});for(const c of[cookie(LOGIN,'',0,'Lax'),...set])h.append('Set-Cookie',c);return new Response(null,{status:302,headers:h})};
  const login=await open(env,LOGIN,req),q=url.searchParams;
  if(!login||login.until<Date.now()||!q.get('state')||q.get('state')!==login.state)return done('expired');
  const picked=login.pick&&(q.get('picked_file_ids')||'').split(/[, ]/)[0];
  if(login.pick&&(q.get('error')||!/^[\w-]{5,200}$/.test(picked)))return done('unpicked');
  if(q.get('error')||!q.get('code'))return done(q.get('error')==='access_denied'?'denied':'failed');
  const r=await google(env,{grant_type:'authorization_code',code:q.get('code'),redirect_uri:back,code_verifier:login.verifier}).catch(()=>null);
  if(!r)return done('unreachable');
  if(!r.ok){const e=(await r.json().catch(()=>null))?.error;console.error('Google refused the sign-in code',r.status,e);return done(e==='invalid_client'||e==='unauthorized_client'?'secret':e==='invalid_grant'?'expired':'failed')}
  const t=await r.json();
  if(!(t.scope||'').split(' ').includes(SCOPE))return done('scope');
  if(!t.refresh_token)return done('nokey');
  return done('ok'+(picked?'&folder='+picked:''),[cookie(SESSION,await seal(env,SESSION,{key:t.refresh_token}),MONTHS6,'Strict')]);
 }
 if(route==='POST /api/google/token'){
  const s=await open(env,SESSION,req);if(!s)return json({error:'signin'},401);
  const r=await google(env,{grant_type:'refresh_token',refresh_token:s.key}).catch(()=>null);
  if(r?.ok){const t=await r.json();return json({access_token:t.access_token,expires_in:t.expires_in},200,[cookie(SESSION,await seal(env,SESSION,s),MONTHS6,'Strict')])}
  const e=await r?.json().catch(()=>null);
  if(e?.error==='invalid_grant')return json({error:'signin'},401,[cookie(SESSION,'',0,'Strict')]); // access removed or expired
  console.error('Google refused to renew',r?.status,e?.error);return json({error:'google'},502);
 }
 if(route==='POST /api/google/signout')return json({},200,[cookie(SESSION,'',0,'Strict')]);
 return json({error:'not found'},404);
}
export default{fetch:handle};
