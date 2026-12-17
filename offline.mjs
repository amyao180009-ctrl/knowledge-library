import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
const paths = (await readdir("docs", {recursive:true, withFileTypes:true}))
  .filter(entry => entry.isFile() && ![".nojekyll","sw.js"].includes(entry.name))
  .map(entry => (entry.parentPath + "/" + entry.name).replaceAll("\\","/").replace(/^docs\//,""))
  .sort();
const hash = createHash("sha256");
for (const path of paths) hash.update(path).update(await readFile("docs/" + path));
const version = hash.digest("hex").slice(0,20);
const code = `const prefix = "knowledge-library-" + self.registration.scope + "-";
const cacheName = prefix + "${version}";
const base = self.registration.scope;
const routes = new Set(${JSON.stringify(paths)}.map(file => new URL(file,base).href));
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
`;
await writeFile("docs/sw.js",code);
await writeFile("docs/.nojekyll","");
console.log("Offline assets:",paths.length);
