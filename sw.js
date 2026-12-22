// Bewaart de hele app op de telefoon. Een nieuwe versie wordt actief zodra de app opnieuw geopend wordt.
const V="pitcher-3ea1500ba6",F=["./","app.en.js","app.es.js","app.ja.js","app.js","barlow-condensed-latin-700-normal.woff2","barlow-latin-400-normal.woff2","barlow-latin-500-normal.woff2","barlow-latin-600-normal.woff2","data.en.js","data.es.js","data.ja.js","data.js","engine.en.js","engine.es.js","engine.ja.js","engine.js","figure.js","icon-180.png","icon-192.png","icon-512.png","index.html","manifest.webmanifest"];
self.addEventListener("install",e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:"reload"}))))));
self.addEventListener("message",e=>{if(e.data=="nu")self.skipWaiting()});
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("pitcher-")&&x!=V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{if(e.request.method!="GET"||new URL(e.request.url).origin!=location.origin)return;e.respondWith(caches.open(V).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
