// Runs before each Cloudflare deploy. Cloudflare keeps "build" secrets separate from the ones the running
// app can read, and the two lists look alike in Settings. If the Google values were added to the build
// list, this copies them to the app, unless the app already has its own. Values go through a pipe and are never printed.
import {spawnSync} from 'node:child_process';
const names=['GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET'],env=process.env;
const found=Object.fromEntries(names.map(n=>[n,(env[n]||'').trim()]).filter(([,v])=>v));
if(env.WORKERS_CI!=='1'||env.WORKERS_CI_BRANCH!=='main'){/* only for the live site */}
else if(!Object.keys(found).length)console.log('Google sign-in: no build secrets to copy.');
else{
 const name=env.WRANGLER_CI_OVERRIDE_NAME||'netacha';
 const run=(args,input='')=>spawnSync('npx',['wrangler','secret',...args,'--name',name],{input,encoding:'utf8',stdio:['pipe','pipe','pipe'],timeout:60000});
 let has;try{has=JSON.parse(run(['list','--format','json']).stdout).map(s=>s.name)}catch{}
 const need=has&&Object.fromEntries(Object.entries(found).filter(([n])=>!has.includes(n)));
 if(!need)console.log('Google sign-in: could not check the app\'s secrets, so nothing was copied.');
 else if(!Object.keys(need).length)console.log('Google sign-in: the app already has its secrets.');
 else copy(need,run);
}
function copy(need,run){
 const r=run(['bulk'],JSON.stringify(need));
 let out=(r.stdout||'')+(r.stderr||'');for(const v of Object.values(found))out=out.replaceAll(v,'***');
 console.log(r.status===0?`Google sign-in: copied ${Object.keys(need).join(' and ')} to the app.`:'Google sign-in: could not copy the secrets. The site still deploys.\n'+out);
}
