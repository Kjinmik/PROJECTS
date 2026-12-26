const CACHE='volleypong-7.0-txt-v2';
const ASSETS=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-180.png'];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(CACHE).then(c=>Promise.all(ASSETS.map(u=>fetch(u).then(r=>{ if(r&&r.ok) return c.put(u,r); }).catch(()=>{})))).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET') return;
  const url=new URL(e.request.url);
  // navegação e index.html: rede primeiro (pega a versão nova); sem rede, usa o cache
  const page=e.request.mode==='navigate'||/\/(index\.html)?$/.test(url.pathname);
  if(page){
    e.respondWith(fetch(e.request).then(r=>{ if(r&&r.ok&&url.origin===location.origin){ caches.open(CACHE).then(c=>c.put(e.request,r.clone())).catch(()=>{}); } return r; }).catch(()=>caches.match(e.request).then(hit=>hit||caches.match('./index.html'))));
    return;
  }
  // demais arquivos: cache primeiro, atualizando o cache pela rede
  e.respondWith(caches.match(e.request).then(hit=>{
    const net=fetch(e.request).then(r=>{ if(r&&r.ok&&url.origin===location.origin){ caches.open(CACHE).then(c=>c.put(e.request,r.clone())); } return r; }).catch(()=>hit);
    return hit||net;
  }));
});
