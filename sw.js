/* Offline cache. App files: network first, cache as fallback. AI model files (background blur): cache first,
   so after the first successful load the AI blur also works without internet. */
const C='cinecam-v9',AI='cinecam-ai-1',F=['./','index.html','studio.html','editor.html','director.html','manifest.json','icon.svg',
  'css/app.css','css/studio.css','css/editor.css',
  'js/camera.js','js/disk.js','js/aids.js','js/tools.js','js/app.js','js/extras.js','js/extras2.js','js/extras3.js','js/extras4.js',
  'js/looks.js','js/grade.js','js/face.js','js/modes.js','js/shoot.js','js/qr.js','js/link.js','js/remote.js','js/studio-cam.js','js/ui.js',
  'js/director.js','js/store.js','js/studio.js','js/editor.js'];
const AIHOST=/(^|\.)jsdelivr\.net$|^storage\.googleapis\.com$|(^|\.)huggingface\.co$|(^|\.)hf\.co$/;
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==AI).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;let u;try{u=new URL(r.url)}catch(x){return}
  if(AIHOST.test(u.hostname)){
    e.respondWith(caches.open(AI).then(c=>c.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok)c.put(r,res.clone()).catch(()=>{});return res}))));return;
  }
  if(u.origin!==self.location.origin)return;
  e.respondWith(fetch(r).catch(()=>caches.match(r).then(m=>m||(r.mode==='navigate'?caches.match('index.html'):Response.error()))));
});
