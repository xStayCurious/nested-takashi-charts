// Keeps the app usable offline. Online, the newest files always win.
const CACHE='netacha-1';
const FILES=['./','index.html','about.html','styles.css','app.js','model.js','markdown.js','sync.js','zip.js','drive.js','folder.js','config.js','manifest.webmanifest','icons/icon-192.png',...[400,500,700,900].map(w=>`fonts/zen-${w}.woff2`)];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/'))return; // never store sign-in traffic
 e.respondWith(fetch(e.request).then(r=>{if(r.ok&&!r.redirected){const c=r.clone();e.waitUntil(caches.open(CACHE).then(x=>x.put(e.request,c)))}return r})
  .catch(async()=>await caches.match(e.request,{ignoreSearch:true})||(e.request.mode==='navigate'?caches.match('index.html'):Response.error())));
});
