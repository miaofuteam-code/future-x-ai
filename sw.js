/* FUTURE X AI: deliberately cache only a self-contained offline utility. */
"use strict";
const CACHE="future-x-ai-pwa-offline-11.4.0";
const BASE=new URL(self.registration.scope);
const OFFLINE=new URL("offline.html",BASE).href;
const navigationPaths=new Set([BASE.pathname,new URL("index.html",BASE).pathname,new URL("offline.html",BASE).pathname]);
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache=>cache.add(new Request(OFFLINE,{cache:"reload",credentials:"omit"}))));
});
self.addEventListener("activate", event => {
  event.waitUntil((async()=>{
    for(const key of await caches.keys()) {
      if(key.startsWith("future-x-ai-pwa-offline-")&&key!==CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event=>{
  const request=event.request;
  const url=new URL(request.url);
  if(request.method!=="GET" || request.mode!=="navigate" || url.origin!==BASE.origin ||
    !navigationPaths.has(url.pathname) || url.search || url.hash || request.headers.has("Authorization")) return;
  event.respondWith(fetch(request).catch(async()=>{
    const cache=await caches.open(CACHE);
    return await cache.match(OFFLINE) || new Response("FUTURE X AI is offline. Reconnect and try again.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});
  }));
});
