const CACHE='qsocat-v34';
const ASSETS=['./','./index.html','./style.css','./nearby.css','./hf-modes.css','./theme.css','./app.js','./qsomap.js','./dxcluster.js','./propagation.js','./radio.js','./mapfix.js','./nearby.js','./manual.js','./hf-modes.js','./radio-suite.js','./radio-advanced.js','./repeaters.js','./chirp.js','./manifest.json','./grok_1792413580931.jpg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET')return;
 const u=new URL(r.url);
 /* Només l'app i Leaflet van a la memòria cau; les dades en directe (propagació, DX) i els mapes van sempre a la xarxa. */
 if(u.origin!==location.origin&&u.hostname!=='unpkg.com')return;
 e.respondWith(caches.match(r).then(c=>c||fetch(r).then(res=>{if(res.ok){const k=res.clone();caches.open(CACHE).then(x=>x.put(r,k))}return res}).catch(()=>r.mode==='navigate'?caches.match('./index.html'):Response.error())));
});
