const C='cinecam-v7',F=['./','index.html','css/app.css','js/camera.js','js/aids.js','js/tools.js','js/app.js','js/extras.js','js/extras2.js','js/extras3.js','js/extras4.js','js/grade.js','js/shoot.js','js/qr.js','js/link.js','js/remote.js','js/director.js','director.html','studio.html','css/studio.css','js/store.js','js/studio.js','js/studio-cam.js','manifest.json','icon.svg'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)))});
