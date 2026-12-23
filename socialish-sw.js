// Network-only worker: never persist member content or authentication responses.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const r=event.request;
 if(r.mode!=='navigate'||new URL(r.url).origin!==self.location.origin)return;
 event.respondWith(fetch(r).catch(()=>new Response('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>socialish.</title><body style="background:#09090b;color:#f1ede5;font:18px system-ui;padding:32px"><h1>socialish.</h1><p>you’re offline. reconnect to keep in touch.</p><button onclick="location.reload()">try again.</button></body>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});
self.addEventListener('push',event=>{
 event.waitUntil(self.registration.showNotification('socialish.',{body:'you have a new update.',icon:'/socialish-home-icon.png',data:{url:'/'}}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
 const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
 const existing=windows.find(c=>new URL(c.url).origin===self.location.origin);
 if(existing)return existing.focus();
 return self.clients.openWindow('/');
 })());
});
