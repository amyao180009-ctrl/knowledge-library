const prefix = "knowledge-library-" + self.registration.scope + "-";
const cacheName = prefix + "26d5365d3c95513a132e";
const base = self.registration.scope;
const routes = new Set(["art/archive.webp","art/coast.webp","art/day.webp","art/english.webp","art/hrsd.webp","art/itom.webp","art/itsm.webp","art/japanese.webp","art/journal.webp","art/night.webp","art/orbit.webp","art/orbit/planet-0.webp","art/orbit/planet-1.webp","art/orbit/planet-2.webp","art/orbit/planet-3.webp","art/orbit/planet-4.webp","art/orbit/planet-5.webp","art/orbit/planet-6.webp","art/orbit/sky.webp","assets/index-CownFR0H.js","assets/index-p1uVj7SA.css","assets/rich-editor-D-4ocddL.js","favicon.svg","index.html","knowledge-hero.webp","learning-clay.webp","library-anime.webp","library-landscape.webp","manifest.webmanifest","study-space.webp"].map(file => new URL(file,base).href));
self.addEventListener("install",event=>{
  event.waitUntil(caches.open(cacheName).then(c => c.addAll([...routes].map(url=>new Request(url,{cache:"reload"})))));
});
self.addEventListener("activate", event=>{
  event.waitUntil(caches.keys().then(ids=>Promise.all(ids.filter(id=>id.startsWith(prefix)&&id!==cacheName).map(id=>caches.delete(id)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch", event=>{
  const request = event.request;
  if (request.method!=="GET" || !request.url.startsWith(base)) return;
  const url = new URL(request.url);
  url.search="";
  const file = url.href===base ? new URL("index.html",base).href : url.href;
  if(!routes.has(file)) return;
  event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(file)) || fetch(request)));
});
