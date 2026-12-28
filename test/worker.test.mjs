import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/index.js';
const O='https://netacha.test',env={GOOGLE_CLIENT_ID:'id',GOOGLE_CLIENT_SECRET:'shh'},SCOPE='https://www.googleapis.com/auth/drive.file';
const post=(p,cookie='',origin=O,body='{}')=>worker.fetch(new Request(O+p,{method:'POST',headers:{Origin:origin,Cookie:cookie},body}),env);
const get=(p,cookie='')=>worker.fetch(new Request(O+p,{headers:{Cookie:cookie}}),env);
const jar=r=>r.headers.getSetCookie().map(c=>c.split(';')[0]).filter(c=>!c.endsWith('=')).join('; ');
const reply=(body,status=200)=>{const seen=[];globalThis.fetch=async(u,o)=>{seen.push(Object.fromEntries(o.body));return new Response(JSON.stringify(body),{status})};return seen};
async function signIn(){
 const s=await post('/api/google/start'),q=new URL((await s.json()).url).searchParams;
 const seen=reply({refresh_token:'long-lived',access_token:'x',scope:SCOPE});
 return{r:await get('/api/google/callback?code=c&state='+q.get('state'),jar(s)),q,seen,login:jar(s)};
}
test('sign-in, renewal and sign-out',async()=>{
 const{r,q,seen}=await signIn();
 assert.equal(q.get('scope'),SCOPE);assert.equal(q.get('access_type'),'offline');assert.equal(q.get('redirect_uri'),O+'/api/google/callback');
 assert.equal(r.headers.get('Location'),'/?google=ok');assert.equal(seen[0].code,'c');assert.ok(seen[0].code_verifier);
 const c=r.headers.getSetCookie().find(c=>c.startsWith('__Host-netacha='));
 for(const w of['HttpOnly','Secure','SameSite=Strict','Path=/'])assert.match(c,new RegExp(w));
 assert.doesNotMatch(c,/long-lived/);
 const s2=reply({access_token:'hour',expires_in:3599}),t=await post('/api/google/token',jar(r));
 assert.deepEqual(await t.json(),{access_token:'hour',expires_in:3599});assert.equal(s2[0].refresh_token,'long-lived');
 assert.match((await post('/api/google/signout',jar(r))).headers.get('Set-Cookie'),/Max-Age=0/);
});
test('other sites, forged state and tampered cookies are refused',async()=>{
 const{r,login}=await signIn(),good=jar(r);
 assert.equal((await post('/api/google/token',good,'https://evil.test')).status,403);
 assert.equal((await get('/api/google/callback?code=c&state=nope',login)).headers.get('Location'),'/?google=expired');
 assert.equal((await get('/api/google/callback?code=c&state=x')).headers.get('Location'),'/?google=expired');
 assert.equal((await post('/api/google/token',good.slice(0,-3)+'AAA')).status,401);
 assert.equal((await post('/api/google/token',login.replace('-login',''))).status,401);
 assert.equal((await post('/api/google/token')).status,401);
});
test('withdrawn access signs out, but a Google outage does not',async()=>{
 const good=jar((await signIn()).r);
 reply({error:'invalid_grant'},400);let t=await post('/api/google/token',good);assert.equal(t.status,401);assert.match(t.headers.get('Set-Cookie'),/Max-Age=0/);
 reply({error:'server'},503);t=await post('/api/google/token',good);assert.equal(t.status,502);assert.equal(t.headers.get('Set-Cookie'),null);
});
test('a wrong client secret is named as the problem',async()=>{
 const s=await post('/api/google/start'),q=new URL((await s.json()).url).searchParams;reply({error:'invalid_client'},401);
 assert.equal((await get('/api/google/callback?code=c&state='+q.get('state'),jar(s))).headers.get('Location'),'/?google=secret');
});
test('choosing a folder passes back only a well-formed folder id',async()=>{
 const go=async more=>{const s=await post('/api/google/start','',O,'{"hint":"a@b.c","pick":true}'),q=new URL((await s.json()).url).searchParams;
  assert.equal(q.get('trigger_onepick'),'true');assert.equal(q.get('allow_folder_selection'),'true');assert.equal(q.get('scope'),SCOPE);
  reply({refresh_token:'r',access_token:'x',scope:SCOPE});const r=await get('/api/google/callback?state='+q.get('state')+more,jar(s));return[r.headers.get('Location'),r.headers.getSetCookie().some(c=>c.startsWith('__Host-netacha='))]};
 assert.deepEqual(await go('&code=c&picked_file_ids=1AbC-d_9xyz'),['/?google=ok&folder=1AbC-d_9xyz',true]);
 for(const bad of['&code=c','&error=access_denied','&code=c&picked_file_ids=%0d%0aSet-Cookie:x'])assert.deepEqual(await go(bad),['/?google=unpicked',false]); // and stays signed in
 assert.equal(new URL((await(await post('/api/google/start')).json()).url).searchParams.has('trigger_onepick'),false);
});
test('reports when it is not set up',async()=>{
 const r=await worker.fetch(new Request(O+'/api/google'),{});assert.deepEqual(await r.json(),{ready:false,missing:['GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET']});
 const s=await worker.fetch(new Request(O+'/api/google'),{GOOGLE_CLIENT_ID:'id\n',GOOGLE_CLIENT_SECRET:' '});assert.deepEqual(await s.json(),{ready:false,missing:['GOOGLE_CLIENT_SECRET']});
});
