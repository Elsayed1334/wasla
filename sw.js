const CACHE='wasla-v1';
const SHELL=['./','./manifest.json','./icon-192.png','./icon-512.png','./style.css?v=16','./app.js?v=13'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>Promise.all(SHELL.map(u=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  var u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  if(u.pathname.indexOf('/wasla/')!==0)return;
  e.respondWith(
    fetch(e.request).then(function(r){
      if(r.ok){var c=r.clone();caches.open(CACHE).then(function(ca){ca.put(e.request,c)}).catch(function(){})}
      return r;
    }).catch(function(){
      return caches.match(e.request,{ignoreSearch:true}).then(function(hit){
        return hit||caches.match('./');
      });
    })
  );
});
